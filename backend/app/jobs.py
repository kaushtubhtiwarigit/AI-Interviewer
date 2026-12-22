"""Single-instance background jobs with database work off the audio event loop."""

import asyncio
import logging
import os
import time
from datetime import datetime, timedelta, timezone
from html import escape

import httpx
from sqlalchemy import delete, select, update

from .models import (
    CandidateProfile,
    CreationKey,
    Interview,
    Invitation,
    Organisation,
    ProjectContext,
    Report,
    Runtime,
    Session,
    Turn,
)

logger = logging.getLogger("elevatebox")


def install_jobs(app, sessions, evaluate, dev_providers):
    def cleanup():
        cutoff = datetime.now(timezone.utc) - timedelta(
            days=int(os.getenv("RETENTION_DAYS", "30"))
        )
        with sessions() as db:
            expired = list(
                db.scalars(select(Interview.id).where(Interview.created_at < cutoff))
            )
            for interview_id in expired:
                for model in (
                    Turn,
                    Report,
                    Runtime,
                    Session,
                    Invitation,
                    CandidateProfile,
                    ProjectContext,
                    CreationKey,
                ):
                    db.execute(delete(model).where(model.interview_id == interview_id))
                db.execute(delete(Interview).where(Interview.id == interview_id))
            db.commit()

    def pending_invitations():
        with sessions() as db:
            pending = list(
                db.scalars(
                    select(Invitation)
                    .where(Invitation.delivery == "pending", Invitation.attempts < 5)
                    .limit(10)
                )
            )
            result = []
            for invitation in pending:
                if dev_providers():
                    invitation.delivery = "development_outbox"
                    continue
                if not os.getenv("RESEND_API_KEY"):
                    continue
                interview = db.get(Interview, invitation.interview_id)
                company = db.get(Organisation, interview.recruiter_id)
                invitation.attempts += 1
                text = (
                    f"{company.name if company else os.getenv('COMPANY_NAME', 'Hiring team')} invited you to an interview.\n"
                    f"Role: {interview.role}\nType: {interview.interview_type}\nDuration: {interview.duration} minutes\n"
                    f"Deadline: {interview.deadline.isoformat()}\nResume PDF required.\n"
                    f"GitHub required: {interview.github_required}\n{invitation.link}"
                )
                result.append(
                    (
                        invitation.interview_id,
                        interview.candidate_email,
                        invitation.link,
                        text,
                    )
                )
            db.commit()
            return result

    def delivered(interview_id):
        with sessions() as db:
            invitation = db.get(Invitation, interview_id)
            if invitation:
                invitation.delivery = "sent"
                db.commit()

    def pending_reports():
        with sessions() as db:
            for stale in db.scalars(select(Report).where(Report.status == "running")):
                if stale.data.get("job_started", 0) < time.time() - 90:
                    stale.status = "pending"
            db.commit()
            return list(
                db.scalars(
                    select(Report.interview_id)
                    .where(Report.status == "pending", Report.attempts < 3)
                    .limit(10)
                )
            )

    def claim_report(interview_id):
        with sessions() as db:
            claimed = db.execute(
                update(Report)
                .where(Report.interview_id == interview_id, Report.status == "pending")
                .values(
                    status="running",
                    attempts=Report.attempts + 1,
                    data={"job_started": time.time()},
                )
            ).rowcount
            db.commit()
            return bool(claimed)

    def retry_report(interview_id):
        with sessions() as db:
            report = db.get(Report, interview_id)
            if report:
                report.status = "pending"
                db.commit()

    async def process():
        next_cleanup = 0
        while True:
            try:
                if time.time() >= next_cleanup:
                    await asyncio.to_thread(cleanup)
                    next_cleanup = time.time() + 3600
                for interview_id, email, link, text in await asyncio.to_thread(
                    pending_invitations
                ):
                    async with httpx.AsyncClient(timeout=15) as client:
                        result = await client.post(
                            "https://api.resend.com/emails",
                            headers={
                                "Authorization": "Bearer "
                                + os.environ["RESEND_API_KEY"],
                                "Idempotency-Key": interview_id,
                            },
                            json={
                                "from": os.getenv(
                                    "EMAIL_FROM", "elevateBox <onboarding@resend.dev>"
                                ),
                                "to": [email],
                                "subject": "Your interview invitation",
                                "text": text,
                                "html": '<div style="font-family:Arial,sans-serif;max-width:560px;margin:32px auto"><h2>elevateBox</h2><h1>Your interview invitation</h1><p style="white-space:pre-line">'
                                + escape(text.rsplit("\n", 1)[0])
                                + '</p><p><a href="'
                                + escape(link, quote=True)
                                + '">View your interview</a></p><p>Sign in with the Google account matching your invited email address.</p></div>',
                            },
                        )
                    if result.is_success:
                        await asyncio.to_thread(delivered, interview_id)
                for interview_id in await asyncio.to_thread(pending_reports):
                    if not await asyncio.to_thread(claim_report, interview_id):
                        continue
                    try:
                        await asyncio.wait_for(
                            evaluate(interview_id, sessions), timeout=60
                        )
                    except Exception:
                        logger.exception(
                            "evaluation_failed", extra={"interview_id": interview_id}
                        )
                        await asyncio.to_thread(retry_report, interview_id)
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("background_job_failed")
            await asyncio.sleep(3)

    @app.on_event("startup")
    async def start_jobs():
        app.state.worker = asyncio.create_task(process())

    @app.on_event("shutdown")
    async def stop_jobs():
        app.state.worker.cancel()
        await asyncio.gather(app.state.worker, return_exceptions=True)
