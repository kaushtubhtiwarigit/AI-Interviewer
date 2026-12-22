"""Bounded live-session admission and durable text-only checkpoints."""

import asyncio
import os
import time
from datetime import datetime, timezone
from threading import Lock

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from .models import (
    CandidateProfile,
    Interview,
    ProjectContext,
    Report,
    Runtime,
    Session,
    Turn,
)

LEASE_SECONDS = 15
CHECKPOINT_SECONDS = 2


async def database_call(function, *args):
    """Wait for an in-flight transaction even if its caller is cancelled."""
    task = asyncio.create_task(asyncio.to_thread(function, *args))
    try:
        return await asyncio.shield(task)
    except asyncio.CancelledError:
        await task
        raise


def timestamp(value):
    return (
        value.replace(tzinfo=timezone.utc).timestamp()
        if value.tzinfo is None
        else value.timestamp()
    )


class VoiceSlots:
    """Single-process admission. The initial EC2 deployment runs one API worker."""

    def __init__(self, limit=None):
        self.limit = (
            int(os.getenv("MAX_ACTIVE_INTERVIEWS", "10")) if limit is None else limit
        )
        if self.limit < 1:
            raise ValueError("MAX_ACTIVE_INTERVIEWS must be positive")
        self._owners = set()
        self._lock = Lock()

    def acquire(self, owner):
        with self._lock:
            if len(self._owners) >= self.limit:
                return False
            self._owners.add(owner)
            return True

    def release(self, owner):
        with self._lock:
            self._owners.discard(owner)

    @property
    def active(self):
        with self._lock:
            return len(self._owners)


class VoiceStore:
    """Synchronous operations called in threads, never once per audio frame."""

    def __init__(self, sessions):
        self.sessions = sessions

    def claim(self, interview_id, user, owner, candidate_name):
        with self.sessions() as db:
            interview = db.get(Interview, interview_id)
            consent = db.scalar(
                select(Session).where(Session.interview_id == interview_id)
            )
            if (
                not interview
                or user != (interview.candidate_email, "candidate")
                or not consent
            ):
                raise HTTPException(
                    403, "Complete preparation and consent before joining"
                )
            if (
                interview.status == "completed"
                or timestamp(interview.deadline) <= time.time()
            ):
                raise HTTPException(409, "Interview is completed or expired")
            profile = db.get(CandidateProfile, interview_id)
            if not profile:
                raise HTTPException(409, "Complete your profile before joining")
            runtime = db.get(Runtime, interview_id)
            if not runtime:
                db.add(
                    Runtime(
                        interview_id=interview_id,
                        state={"elapsed": 0, "question": "", "turn": 0},
                    )
                )
                try:
                    db.commit()
                except IntegrityError:
                    db.rollback()
            claimed = db.execute(
                update(Runtime)
                .where(
                    Runtime.interview_id == interview_id,
                    Runtime.lease_until < time.time(),
                )
                .values(owner=owner, lease_until=time.time() + LEASE_SECONDS)
            ).rowcount
            db.commit()
            if not claimed:
                raise HTTPException(409, "Interview already active")
            state = dict(db.get(Runtime, interview_id).state)
            # Transport receipts are connection-scoped, not durable audio storage.
            state.pop("ack", None)
            state.setdefault("elapsed", 0)
            state.setdefault("turn", 0)
            state.setdefault("question", "")
            state.setdefault(
                "question_turn", state["turn"] if state["question"] else -1
            )
            state.setdefault("started_at", datetime.now(timezone.utc).isoformat())
            state.setdefault("answer_start", state["elapsed"])
            state["candidate_name"] = candidate_name
            projects = db.get(ProjectContext, interview_id)
            context = {
                "role": interview.role,
                "description": interview.description,
                "resume": profile.resume_text[:6000],
                "projects": projects.sources if projects else [],
                "experience": interview.experience,
                "sections": interview.sections,
            }
            interview.status = "in_progress"
            db.commit()
            return (
                state,
                context,
                interview.duration * 60,
                timestamp(interview.deadline),
            )

    def _checkpoint(self, db, interview_id, owner, state):
        changed = db.execute(
            update(Runtime)
            .where(Runtime.interview_id == interview_id, Runtime.owner == owner)
            .values(state=dict(state), lease_until=time.time() + LEASE_SECONDS)
        ).rowcount
        if not changed:
            raise RuntimeError("Interview ownership lost")

    def checkpoint(self, interview_id, owner, state):
        with self.sessions() as db:
            self._checkpoint(db, interview_id, owner, state)
            db.commit()

    def history(self, interview_id):
        with self.sessions() as db:
            turns = db.scalars(
                select(Turn)
                .where(Turn.interview_id == interview_id)
                .order_by(Turn.sequence.desc())
                .limit(4)
            )
            return [
                {"question": t.question, "answer": t.answer}
                for t in reversed(list(turns))
            ]

    def answer(self, interview_id, owner, previous, state, text):
        with self.sessions() as db:
            self._checkpoint(db, interview_id, owner, state)
            db.add(
                Turn(
                    interview_id=interview_id,
                    sequence=previous["turn"],
                    question=previous["question"],
                    answer=text,
                    section=previous.get("section", 0),
                    elapsed_seconds=previous.get("answer_start", 0),
                )
            )
            db.commit()

    def finish(self, interview_id, owner, state):
        with self.sessions() as db:
            if db.get(Interview, interview_id).status == "completed":
                return
            self._checkpoint(db, interview_id, owner, state)
            db.get(Interview, interview_id).status = "completed"
            if not db.get(Report, interview_id):
                db.add(Report(interview_id=interview_id, status="pending", data={}))
            db.commit()

    def end_for_candidate(self, interview_id, user):
        """Submit confirmed evidence even when the voice transport is unavailable."""
        with self.sessions() as db:
            interview = db.scalar(select(Interview).where(Interview.id == interview_id).with_for_update())
            if not interview or user != (interview.candidate_email, "candidate"):
                raise HTTPException(404, "Interview not found")
            if interview.status == "completed":
                return {"status": "completed"}
            if interview.status != "in_progress":
                raise HTTPException(409, "This interview has not started")
            runtime = db.get(Runtime, interview_id)
            if runtime:
                runtime.state = {**runtime.state, "phase": "ENDED", "finished_at": datetime.now(timezone.utc).isoformat()}
                runtime.owner = None
                runtime.lease_until = 0
            interview.status = "completed"
            if not db.get(Report, interview_id):
                db.add(Report(interview_id=interview_id, status="pending", data={}))
            db.commit()
            return {"status": "completed"}

    def release(self, interview_id, owner, state=None):
        with self.sessions() as db:
            values = {"lease_until": 0, "owner": None}
            if state is not None:
                values["state"] = dict(state)
            db.execute(
                update(Runtime)
                .where(Runtime.interview_id == interview_id, Runtime.owner == owner)
                .values(**values)
            )
            db.commit()
