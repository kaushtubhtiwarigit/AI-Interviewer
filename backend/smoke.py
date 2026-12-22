"""External development workflow smoke test against a running application."""

import json
import os
import time
import uuid
from datetime import datetime, timedelta, timezone
from io import BytesIO
from urllib.parse import urlsplit

import httpx
from pypdf import PdfWriter
from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
from websockets.sync.client import connect


def resume_pdf():
    writer = PdfWriter()
    page = writer.add_blank_page(width=300, height=300)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
    )
    content = DecodedStreamObject()
    content.set_data(
        b"BT /F1 12 Tf 10 250 Td (Development candidate with operations experience.) Tj ET"
    )
    page[NameObject("/Contents")] = content
    output = BytesIO()
    writer.write(output)
    return output.getvalue()


def run():
    base = os.getenv("SMOKE_API_URL", "http://localhost:8000")
    with httpx.Client(base_url=base, timeout=20) as client:
        config = client.get("/auth/config").json()
        if not config.get("development_providers"):
            raise RuntimeError(
                "This smoke test requires isolated development providers"
            )
        client.post("/auth/development", json={"role": "recruiter"}).raise_for_status()
        settings = {
            "role": "Operations Specialist",
            "interview_type": "non-technical",
            "experience": "Mid-Level",
            "description": "Resolve supplier delays and explain practical operational trade-offs.",
            "duration": 5,
        }
        blueprint = client.post("/blueprints", json=settings)
        blueprint.raise_for_status()
        created = client.post(
            "/interviews",
            headers={"Idempotency-Key": str(uuid.uuid4())},
            json={
                **settings,
                "candidate_email": os.getenv(
                    "DEV_CANDIDATE_EMAIL", "candidate@example.com"
                ),
                "deadline": (
                    datetime.now(timezone.utc) + timedelta(days=1)
                ).isoformat(),
                "sections": blueprint.json()["sections"],
            },
        )
        created.raise_for_status()
        interview_id = created.json()["id"]
        token = created.json()["development_link"].split("invitation=")[1]
        client.post("/auth/development", json={"role": "candidate"}).raise_for_status()
        client.post("/invitations/redeem", json={"token": token}).raise_for_status()
        client.post(
            f"/interviews/{interview_id}/resume",
            files={"file": ("resume.pdf", resume_pdf(), "application/pdf")},
        ).raise_for_status()
        client.post(
            f"/interviews/{interview_id}/consent",
            json={"agreed": True, "ai_acknowledged": True},
        ).raise_for_status()
        frontend = urlsplit(created.json()["development_link"])
        headers = {
            "Cookie": "elevatebox_session=" + client.cookies.get("elevatebox_session"),
            "Origin": os.getenv("FRONTEND_URL")
            or frontend.scheme + "://" + frontend.netloc,
        }
        url = base.replace("http", "ws", 1) + f"/interviews/{interview_id}/voice"

        def receive(ws, kind):
            for _ in range(100):
                event = json.loads(ws.recv(timeout=10))
                if event["type"] == kind:
                    return event
            raise RuntimeError("Expected WebSocket event was not received")

        with connect(url, additional_headers=headers) as ws:
            receive(ws, "restored")
            ws.send(json.dumps({"type": "greeting_finished"}))
            asked = receive(ws, "question")
            question = asked["text"]
            ws.send(json.dumps({"type": "playback_finished", "speech_id": asked["speech_id"]}))
            ws.send((0).to_bytes(4, "little") + bytes(1024))
            assert receive(ws, "ack")["sequence"] == 0
        time.sleep(0.3)
        with connect(url, additional_headers=headers) as ws:
            restored = receive(ws, "restored")
            assert restored["ack"] == -1 and restored["question"] == question
            assert restored["audio_sequence_reset"] and not restored["audio_retained"]
            ws.send(
                json.dumps(
                    {
                        "type": "dev_answer",
                        "text": "Development transcript fixture. I would confirm the stock position, contact the supplier, and explain alternatives to the customer.",
                    }
                )
            )
            receive(ws, "question")
            ws.send(json.dumps({"type": "end"}))
            receive(ws, "completed")
        client.post("/auth/development", json={"role": "recruiter"}).raise_for_status()
        for _ in range(20):
            report = client.get("/reports/" + interview_id)
            report.raise_for_status()
            if report.json()["status"] == "ready":
                break
            time.sleep(0.5)
        else:
            raise RuntimeError("Evaluation job did not complete")
        assert len(report.json()["evidence"]) == 1
        assert report.json()["score"]["assessed_score_percent"] is None
        assert client.get(f"/reports/{interview_id}/audio-url").status_code == 404
        assert client.get(f"/reports/{interview_id}/audio").status_code == 404
        client.post(
            f"/reports/{interview_id}/decision", json={"decision": "proceed"}
        ).raise_for_status()
        assert client.get("/reports/" + interview_id).json()["decision"] == "proceed"
        print(
            json.dumps(
                {
                    "status": "passed",
                    "interview_id": interview_id,
                    "workflow": "development non-technical invitation, consent, voice, recovery, evidence and decision",
                }
            )
        )


if __name__ == "__main__":
    run()
