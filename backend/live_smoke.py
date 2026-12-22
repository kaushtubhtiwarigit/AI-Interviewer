"""Exercise the running live voice adapters with development identities and synthetic audio."""

import base64
import asyncio
import json
import os
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from dotenv import load_dotenv
from websockets.sync.client import connect

from smoke import resume_pdf
from app.providers import synthesize

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")


def run():
    base = os.getenv("SMOKE_API_URL", "http://localhost:8000")
    origin = os.getenv(
        "FRONTEND_URL", "http://localhost:" + os.getenv("FRONTEND_PORT", "3000")
    )
    output = {
        "input": "synthetic speech, development cookie identities, real providers",
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }
    with httpx.Client(base_url=base, timeout=90) as client:
        config = client.get("/auth/config").json()
        if not config["development"] or config["development_providers"]:
            raise RuntimeError(
                "Requires local development identities with real providers enabled"
            )
        client.post("/auth/development", json={"role": "recruiter"}).raise_for_status()
        settings = {
            "role": "Backend Developer",
            "interview_type": "technical",
            "experience": "Fresher",
            "description": "Build PostgreSQL order APIs. Explain transaction boundaries and how to prevent duplicate orders.",
            "duration": 5,
        }
        blueprint = client.post("/blueprints", json=settings)
        blueprint.raise_for_status()
        created = client.post(
            "/interviews",
            json={
                **settings,
                "deadline": (
                    datetime.now(timezone.utc) + timedelta(days=1)
                ).isoformat(),
                "candidate_email": "candidate@example.com",
                "sections": blueprint.json()["sections"],
            },
        )
        created.raise_for_status()
        interview_id = created.json()["id"]
        output["interview_id"] = interview_id
        print(
            json.dumps(
                {"stage": "live_blueprint_created", "interview_id": interview_id}
            ),
            flush=True,
        )
        client.post("/auth/development", json={"role": "candidate"}).raise_for_status()
        client.post(
            f"/interviews/{interview_id}/resume",
            files={"file": ("resume.pdf", resume_pdf(), "application/pdf")},
        ).raise_for_status()
        client.post(
            f"/interviews/{interview_id}/consent",
            json={"agreed": True, "ai_acknowledged": True},
        ).raise_for_status()
        prepared = client.get(f"/interviews/{interview_id}/prepare")
        prepared.raise_for_status()
        if not prepared.json()["greeting_pcm"] or prepared.json()["introduced"]:
            raise AssertionError("Greeting was not warmed in the lobby")
        headers = {
            "Cookie": "elevatebox_session=" + client.cookies.get("elevatebox_session"),
            "Origin": origin,
        }
        voice = base.replace("http", "ws", 1) + f"/interviews/{interview_id}/voice"
        questions = []
        chunks = []
        timer_times = []

        def receive(ws, predicate, limit=80):
            started = time.monotonic()
            while time.monotonic() - started < limit:
                event = json.loads(
                    ws.recv(timeout=limit - (time.monotonic() - started))
                )
                if event["type"] == "error":
                    raise RuntimeError(event["message"])
                if event["type"] == "timer":
                    timer_times.append(time.monotonic())
                if event["type"] == "question":
                    questions.append(event["text"])
                if event["type"] == "audio":
                    chunks.append(base64.b64decode(event["data"]))
                if predicate(event):
                    return event
            raise TimeoutError("Expected interview event was not received")

        with connect(voice, additional_headers=headers, max_size=4 * 1024 * 1024) as ws:
            receive(ws, lambda e: e["type"] == "restored")
            ws.send(json.dumps({"type": "greeting_finished"}))
            receive(ws, lambda e: e["type"] == "audio_complete")
            ws.send(json.dumps({"type": "playback_finished"}))
            ws.send((0).to_bytes(4, "little") + bytes(1024))
            receive(ws, lambda e: e["type"] == "ack" and e["sequence"] == 0)
        print(
            json.dumps(
                {
                    "stage": "initial_live_question_and_audio",
                    "audio_chunks": len(chunks),
                }
            ),
            flush=True,
        )
        time.sleep(0.5)
        async def sample_pcm():
            return b"".join([chunk async for chunk in synthesize(
                "I used a database transaction to prevent duplicate orders."
            )])
        pcm = asyncio.run(sample_pcm())
        with connect(voice, additional_headers=headers, max_size=4 * 1024 * 1024) as ws:
            restored = receive(ws, lambda e: e["type"] == "restored")
            if restored["question"] != questions[0] or restored["ack"] != -1:
                raise AssertionError("Live reconnect lost its checkpoint")
            receive(ws, lambda e: e["type"] == "timer")
            ws.send(json.dumps({"type": "playback_finished"}))
            frames = [
                pcm[i : i + 1024].ljust(1024, b"\0") for i in range(0, len(pcm), 1024)
            ] + [bytes(1024)] * 40
            sender_errors = []

            def send_audio():
                started = time.monotonic()
                try:
                    for sequence, frame in enumerate(frames):
                        ws.send(sequence.to_bytes(4, "little") + frame)
                        time.sleep(
                            max(0, started + sequence * 0.032 - time.monotonic())
                        )
                except Exception as exc:
                    sender_errors.append(exc)

            sender = threading.Thread(target=send_audio, daemon=True)
            sender.start()
            receive(ws, lambda e: e["type"] == "audio_complete" and e["turn"] > 0)
            ws.send(json.dumps({"type": "playback_finished"}))
            sender.join(timeout=15)
            if sender_errors:
                raise sender_errors[0]
            if sender.is_alive():
                raise TimeoutError("Audio sender did not finish")
            ws.send(json.dumps({"type": "end"}))
            receive(ws, lambda e: e["type"] == "completed")
        print(
            json.dumps(
                {"stage": "live_answer_and_followup", "questions": len(questions)}
            ),
            flush=True,
        )
        client.post("/auth/development", json={"role": "recruiter"}).raise_for_status()
        for _ in range(100):
            report = client.get("/reports/" + interview_id)
            report.raise_for_status()
            data = report.json()
            if data["status"] == "ready":
                break
            if data["status"] == "failed":
                raise RuntimeError("Live evaluation job failed")
            time.sleep(1)
        else:
            raise TimeoutError("Live evaluation job did not complete")
        if data.get("development") or not data["evidence"]:
            raise AssertionError(
                "Expected real extraction from confirmed synthetic speech"
            )
        if client.get(f"/reports/{interview_id}/audio-url").status_code != 404:
            raise AssertionError("Interview recording endpoint is still available")
        client.post(
            f"/reports/{interview_id}/decision", json={"decision": "do_not_proceed"}
        ).raise_for_status()
        if (
            client.get("/reports/" + interview_id).json()["decision"]
            != "do_not_proceed"
        ):
            raise AssertionError("Decision did not persist")
        output.update(
            {
                "status": "passed",
                "greeting_prepared": True,
                "questions": questions,
                "confirmed_answers": [turn["answer"] for turn in data["evidence"]],
                "ai_audio_chunks": len(chunks),
                "max_timer_gap_seconds": round(
                    max(
                        (b - a for a, b in zip(timer_times, timer_times[1:])), default=0
                    ),
                    3,
                ),
                "invitation_delivery": "not tested; Resend is unconfigured",
            }
        )
        (ROOT / "output/live-smoke.json").write_text(
            json.dumps(output, indent=2), encoding="utf-8"
        )
        print(json.dumps(output), flush=True)


if __name__ == "__main__":
    run()
