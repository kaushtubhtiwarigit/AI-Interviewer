import os
import tempfile
import unittest
import asyncio
import time
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4
import httpx
from io import BytesIO
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

database = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
database.close()
os.environ["ELEVATEBOX_MODE"] = "development"
os.environ["DEV_PROVIDERS"] = "0"
os.environ["ALLOW_TEST_HEADERS"] = "1"
for credential in (
    "OPENAI_API_KEY",
    "GNANI_API_KEY",
    "GNANI_STT_API_KEY",
    "GNANI_TTS_API_KEY",
    "RESEND_API_KEY",
):
    os.environ[credential] = ""
os.environ["DATABASE_URL"] = os.getenv(
    "TEST_DATABASE_URL", "sqlite:///" + database.name.replace("\\", "/")
)

from app.main import app, engine

client = TestClient(app)
recruiter = {"x-dev-user": "recruiter@example.com", "x-dev-role": "recruiter"}
candidate = {"x-dev-user": "candidate@example.com", "x-dev-role": "candidate"}


def receive(ws, kind):
    while True:
        event = ws.receive_json()
        if event["type"] == kind:
            return event


class InterviewApiTest(unittest.TestCase):
    def test_failed_tts_preserves_speech_identity_for_browser_fallback(self):
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session, Runtime
        async def failed_tts(text):
            yield bytes(1024)
            raise RuntimeError("Synthetic speech outage")
        async def fake_stt(frames):
            yield {"type":"connected"}
            async for _ in frames:
                pass
        with SessionLocal() as db:
            item=Interview(recruiter_id="team",candidate_email="candidate@example.com",role="Developer",interview_type="technical",experience="Fresher",description="Fixture",duration=5,deadline=datetime.now(timezone.utc)+timedelta(days=1),github_required=False,sections=[{"name":"APIs","minutes":5,"marks":100,"planned_questions":["How do you test an API?"]}])
            db.add(item);db.flush();interview_id=item.id
            db.add(CandidateProfile(interview_id=interview_id,resume_text="API work",projects=[]))
            db.add(Session(interview_id=interview_id,consent_version="3",checkpoint={}))
            db.commit()
        with patch.dict(os.environ,{"DEV_PROVIDERS":"0","OPENAI_API_KEY":"fixture","GNANI_STT_API_KEY":"fixture","GNANI_TTS_API_KEY":"fixture","ALLOW_TEST_HEADERS":"1"}),patch("app.workflow.synthesize",new=failed_tts),patch("app.workflow.transcribe",new=fake_stt):
            with TestClient(app) as browser:
                with browser.websocket_connect(f"/interviews/{interview_id}/voice",headers=candidate) as ws:
                    receive(ws,"restored")
                    ws.send_json({"type":"greeting_finished"})
                    question=receive(ws,"question")
                    fallback=receive(ws,"audio_fallback")
                    self.assertEqual(fallback["speech_id"],question["speech_id"])
                    self.assertEqual(fallback["text"],question["text"])
                    ws.send_json({"type":"playback_finished","speech_id":fallback["speech_id"]})
                    ws.send_bytes((0).to_bytes(4,"little")+bytes(1024))
                    receive(ws,"ack")
                    with SessionLocal() as db:
                        self.assertEqual(db.get(Runtime,interview_id).state["phase"],"LISTENING")

    def test_http_end_is_owned_idempotent_and_independent_of_voice(self):
        from sqlalchemy import select
        from app.main import SessionLocal
        from app.models import Interview, Runtime, Turn, Report
        with patch.dict(os.environ, {"ALLOW_TEST_HEADERS":"1"}):
            with SessionLocal() as db:
                interview = Interview(recruiter_id="team", candidate_email="candidate@example.com", role="Offline role", interview_type="technical", experience="Fresher", description="Fixture", duration=5, deadline=datetime.now(timezone.utc)+timedelta(days=1), github_required=False, sections=[], status="in_progress")
                db.add(interview)
                db.flush()
                interview_id=interview.id
                db.add(Runtime(interview_id=interview_id, owner="disconnected-owner", lease_until=time.time()+60, state={"elapsed":22,"phase":"LISTENING"}))
                db.add(Turn(interview_id=interview_id, sequence=0, question="Question", answer="Confirmed answer", section=0, elapsed_seconds=12))
                db.commit()
            endpoint=f"/interviews/{interview_id}/end"
            self.assertEqual(client.post(endpoint,headers={"x-dev-user":"other@example.com","x-dev-role":"candidate"}).status_code,404)
            for _ in range(2):
                response=client.post(endpoint,headers=candidate)
                self.assertEqual(response.status_code,200,response.text)
                self.assertEqual(response.json()["status"],"completed")
            with SessionLocal() as db:
                self.assertEqual(db.get(Interview,interview_id).status,"completed")
                runtime=db.get(Runtime,interview_id)
                self.assertEqual(runtime.state["phase"],"ENDED")
                self.assertIn("finished_at",runtime.state)
                self.assertIsNone(runtime.owner)
                self.assertEqual(db.get(Report,interview_id).status,"pending")
                self.assertEqual(db.scalar(select(Turn).where(Turn.interview_id==interview_id)).answer,"Confirmed answer")

    def test_question_sanitizer_and_topic_seconds(self):
        from app.interview_flow import clean_question, topic_seconds

        self.assertEqual(
            clean_question("Hi Sam. I'm Meera. How would you debug this API?"),
            "How would you debug this API?",
        )
        self.assertNotIn("Meera", clean_question("Meera here. What changed?"))
        self.assertEqual(topic_seconds({"minutes": 1, "allotted_seconds": 45}), 45)
        self.assertEqual(topic_seconds({"minutes": 2}), 120)

    def test_speech_identity_echo_gating_repeats_and_counter_recovery(self):
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session, Runtime, Turn
        from sqlalchemy import select

        with SessionLocal() as db:
            item = Interview(
                recruiter_id="development-company", candidate_email="candidate@example.com",
                role="Developer", interview_type="technical", experience="Fresher",
                description="Build APIs", duration=15,
                deadline=datetime.now(timezone.utc) + timedelta(days=1), github_required=False,
                sections=[{"name": "API reliability", "minutes": 15, "marks": 100,
                           "max_follow_ups": 0}],
            )
            db.add(item)
            db.flush()
            interview_id = item.id
            db.add(CandidateProfile(interview_id=interview_id, resume_text="API work", projects=[]))
            db.add(Session(interview_id=interview_id, consent_version="3", checkpoint={}))
            db.commit()

        with patch.dict(os.environ, {"DEV_PROVIDERS": "1"}), TestClient(app) as browser:
            browser.post("/auth/development", json={"role": "candidate"}).raise_for_status()
            with browser.websocket_connect(f"/interviews/{interview_id}/voice") as ws:
                receive(ws, "restored")
                ws.send_json({"type": "dev_answer", "text": "Echo of the greeting."})
                ws.send_json({"type": "greeting_finished"})
                first = receive(ws, "question")
                self.assertEqual(first["question_number"], 1)
                self.assertNotIn("total_questions", first)
                ws.send_json({"type": "dev_answer", "text": "Echo of the question."})
                ws.send_json({"type": "playback_finished", "speech_id": "stale-speech"})
                ws.send_json({"type": "dev_answer", "text": "Still not a candidate answer."})
                ws.send_bytes((0).to_bytes(4, "little") + bytes(1024))
                receive(ws, "ack")
                with SessionLocal() as db:
                    self.assertEqual(db.get(Runtime, interview_id).state["turn"], 0)
                ws.send_json({"type": "playback_finished", "speech_id": first["speech_id"]})
                ws.send_json({"type": "dev_answer", "text": "I used idempotency keys."})
                second = receive(ws, "question")
                self.assertEqual(second["question_number"], 2)
                self.assertEqual(second["section"], first["section"])
                self.assertNotEqual(second["text"], first["text"])
                ws.send_json({"type": "repeat_question"})
                repeat = receive(ws, "question")
                self.assertEqual(repeat["text"], second["text"])
                self.assertEqual(repeat["question_number"], 2)
                self.assertNotEqual(repeat["speech_id"], second["speech_id"])
                ws.send_json({"type": "playback_finished", "speech_id": second["speech_id"]})
                ws.send_json({"type": "dev_answer", "text": "Stale playback must not unlock input."})
                ws.send_bytes((1).to_bytes(4, "little") + bytes(1024))
                receive(ws, "ack")
                with SessionLocal() as db:
                    self.assertEqual(db.get(Runtime, interview_id).state["turn"], 1)
            with browser.websocket_connect(f"/interviews/{interview_id}/voice") as ws:
                restored = receive(ws, "restored")
                self.assertEqual(restored["question_number"], 2)
                replay = receive(ws, "question")
                self.assertEqual(replay["question_number"], 2)
                self.assertNotEqual(replay["speech_id"], repeat["speech_id"])
                ws.send_json({"type": "playback_finished", "speech_id": replay["speech_id"]})
                ws.send_json({"type": "dev_answer", "text": "I tested duplicate requests."})
                self.assertEqual(receive(ws, "question")["question_number"], 3)
                ws.send_json({"type": "end"})
                receive(ws, "completed")
            self.assertEqual(browser.get(f"/interviews/{interview_id}").json()["status"], "completed")
        with SessionLocal() as db:
            answers = list(db.scalars(select(Turn).where(Turn.interview_id == interview_id).order_by(Turn.sequence)))
            self.assertEqual([turn.answer for turn in answers], ["I used idempotency keys.", "I tested duplicate requests."])

    def test_lobby_greeting_and_main_question_progress(self):
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session

        with SessionLocal() as db:
            item = Interview(
                recruiter_id="development-company", candidate_email="candidate@example.com",
                role="Developer", interview_type="technical", experience="Fresher",
                description="Build APIs", duration=5,
                deadline=datetime.now(timezone.utc) + timedelta(days=1),
                github_required=False,
                sections=[
                    {"name": "Introduction", "minutes": 1, "marks": 0, "max_follow_ups": 1},
                    {"name": "APIs", "minutes": 3, "marks": 100, "max_follow_ups": 0},
                    {"name": "Closing", "minutes": 1, "marks": 0},
                ],
            )
            db.add(item)
            db.flush()
            interview_id = item.id
            db.add(CandidateProfile(interview_id=interview_id, resume_text="API work", projects=[]))
            db.add(Session(interview_id=interview_id, consent_version="3", checkpoint={}))
            db.commit()

        with patch.dict(os.environ, {"DEV_PROVIDERS": "1"}), TestClient(app) as browser:
            browser.post("/auth/development", json={"role": "candidate"}).raise_for_status()
            warm = browser.get(f"/interviews/{interview_id}/prepare")
            self.assertEqual(warm.status_code, 200, warm.text)
            self.assertIn("I'm Meera", warm.json()["greeting"])
            self.assertFalse(warm.json()["introduced"])
            with browser.websocket_connect(f"/interviews/{interview_id}/voice") as ws:
                restored = ws.receive_json()
                self.assertEqual(restored["phase"], "LOBBY")
                ws.send_json({"type": "greeting_finished"})
                first = ws.receive_json()
                while first["type"] != "question":
                    first = ws.receive_json()
                self.assertEqual(first["question_number"], 1)
                self.assertNotIn("Meera", first["text"])
                ws.send_json({"type": "playback_finished"})
                ws.send_json({"type": "dev_answer", "text": "I built an API."})
                follow = ws.receive_json()
                while follow["type"] != "question":
                    follow = ws.receive_json()
                self.assertEqual(follow["question_number"], 2)
                self.assertNotEqual(follow["speech_id"], first["speech_id"])
                ws.send_json({"type": "playback_finished"})
                ws.send_json({"type": "dev_answer", "text": "I checked latency."})
                next_topic = ws.receive_json()
                while next_topic["type"] != "question":
                    next_topic = ws.receive_json()
                self.assertEqual(next_topic["question_number"], 3)
                self.assertEqual(next_topic["section"], "APIs")
                ws.send_json({"type": "end"})
                while ws.receive_json()["type"] != "completed":
                    pass

    def test_slow_followup_uses_bounded_topic_specific_fallback(self):
        import json
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session

        with SessionLocal() as db:
            item = Interview(
                recruiter_id="development-company", candidate_email="candidate@example.com",
                role="Developer", interview_type="technical", experience="Fresher",
                description="Build APIs", duration=5,
                deadline=datetime.now(timezone.utc) + timedelta(days=1),
                github_required=False,
                sections=[{"name": "APIs", "minutes": 5, "marks": 100,
                           "max_follow_ups": 1, "planned_questions": ["How do you debug a slow API?"]}],
            )
            db.add(item)
            db.flush()
            interview_id = item.id
            db.add(CandidateProfile(interview_id=interview_id, resume_text="API work", projects=[]))
            db.add(Session(interview_id=interview_id, consent_version="3", checkpoint={}))
            db.commit()

        async def fake_tts(text):
            yield bytes(1024)

        reasoning_contexts = []

        async def slow_question(*args):
            reasoning_contexts.append(json.loads(args[1]))
            await asyncio.sleep(5)
            return "What would you check next?"

        async def fake_stt(frames):
            async for _ in frames:
                pass
            yield {"type": "transcript", "text": "I checked the logs.", "utterance_id": "fallback-test"}

        with patch.dict(os.environ, {"DEV_PROVIDERS": "0", "OPENAI_API_KEY": "fixture",
                                  "GNANI_STT_API_KEY": "fixture", "GNANI_TTS_API_KEY": "fixture"}), \
             patch("app.workflow.synthesize", new=fake_tts), \
             patch("app.workflow.transcribe", new=fake_stt), \
             patch("app.workflow.interview_question", new=slow_question):
            with TestClient(app) as browser:
                browser.post("/auth/development", json={"role": "candidate"}).raise_for_status()
                browser.get(f"/interviews/{interview_id}/prepare").raise_for_status()
                with browser.websocket_connect(f"/interviews/{interview_id}/voice") as ws:
                    receive(ws, "restored")
                    ws.send_json({"type": "greeting_finished"})
                    receive(ws, "audio_complete")
                    ws.send_json({"type": "playback_finished"})
                    ws.send_bytes((0).to_bytes(4, "little") + bytes(1024))
                    receive(ws, "ack")
                    self.assertEqual(reasoning_contexts, [])
                    start = time.monotonic()
                    ws.send_json({"type": "finish_answer"})
                    followup = receive(ws, "question")
                    self.assertIn("APIs", followup["text"])
                    self.assertIn("verify", followup["text"])
                    receive(ws, "audio")
                    self.assertLess(time.monotonic() - start, 3.5)
                    self.assertEqual(reasoning_contexts[0]["latest_completed_answer"]["answer"], "I checked the logs.")
                    ws.send_json({"type": "end"})
                    receive(ws, "completed")

    def test_followup_receives_completed_answer_and_role_context(self):
        import json
        from app.workflow import select_question

        context = {"role": "Backend Developer", "description": "Build Python APIs",
                   "experience": "Fresher", "resume": "Built a Flask service",
                   "projects": [{"name": "orders-api"}]}
        topic = {"name": "API reliability", "planned_questions": [
            "How do you handle failed requests?", "An unrelated planned follow-up?"
        ]}
        history = [{"question": "How do you handle failed requests?",
                    "answer": "I used idempotency keys to prevent duplicate orders."}]
        agent = AsyncMock(return_value="How did you check that the idempotency key prevented duplicate orders?")
        with patch.dict(os.environ, {"DEV_PROVIDERS": "0"}), patch("app.workflow.interview_question", new=agent):
            result = asyncio.run(select_question(context, topic, 1, history))
        self.assertIn("idempotency", result)
        supplied = json.loads(agent.call_args.args[1])
        self.assertEqual(supplied["latest_completed_answer"], history[-1])
        self.assertEqual(supplied["current_section"], topic)
        self.assertEqual(supplied["projects"], context["projects"])
        self.assertTrue(supplied["follow_up"])

    def test_lobby_does_not_wait_for_first_question_audio(self):
        from threading import Event
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session

        with SessionLocal() as db:
            item = Interview(
                recruiter_id="development-company", candidate_email="candidate@example.com",
                role="Developer", interview_type="technical", experience="Fresher",
                description="Build APIs", duration=5,
                deadline=datetime.now(timezone.utc) + timedelta(days=1), github_required=False,
                sections=[{"name": "APIs", "minutes": 5, "marks": 100,
                           "planned_questions": ["How do you debug a slow API?"]}],
            )
            db.add(item)
            db.flush()
            interview_id = item.id
            db.add(CandidateProfile(interview_id=interview_id, resume_text="API work", projects=[]))
            db.add(Session(interview_id=interview_id, consent_version="3", checkpoint={}))
            db.commit()
        question_audio_started = Event()
        question_audio_finished = Event()

        async def delayed_question_audio(text):
            if text == "How do you debug a slow API?":
                question_audio_started.set()
                await asyncio.sleep(5)
                question_audio_finished.set()
            yield bytes(1024)

        with patch.dict(os.environ, {"DEV_PROVIDERS": "0"}), \
             patch("app.workflow.synthesize", new=delayed_question_audio), \
             patch("app.workflow.generate_response", new=AsyncMock(return_value='{"assessments":[]}')):
            with TestClient(app) as browser:
                browser.post("/auth/development", json={"role": "candidate"}).raise_for_status()
                started = time.monotonic()
                result = browser.get(f"/interviews/{interview_id}/prepare")
                self.assertEqual(result.status_code, 200, result.text)
                self.assertTrue(result.json()["greeting_pcm"])
                self.assertTrue(question_audio_started.is_set())
                self.assertFalse(question_audio_finished.is_set())
                self.assertLess(time.monotonic() - started, 1.2)

    def test_live_speech_pipeline_persists_text_without_recording(self):
        from app.main import SessionLocal
        from app.models import CandidateProfile, Interview, Runtime, Session, Turn
        from sqlalchemy import inspect, select

        with SessionLocal() as db:
            interview = Interview(
                recruiter_id="development-company",
                candidate_email="candidate@example.com",
                role="Developer",
                interview_type="technical",
                experience="Fresher",
                description="APIs",
                duration=10,
                deadline=datetime.now(timezone.utc) + timedelta(days=1),
                github_required=False,
                sections=[{"name": "APIs", "minutes": 10, "marks": 100}],
            )
            db.add(interview)
            db.flush()
            interview_id = interview.id
            db.add(
                CandidateProfile(
                    interview_id=interview_id, resume_text="API experience", projects=[]
                )
            )
            db.add(
                Session(
                    interview_id=interview_id,
                    consent_version="3",
                    checkpoint={"recording": False},
                )
            )
            db.commit()

        consumed = []

        async def fake_stt(frames):
            yield {"type": "connected"}
            async for frame in frames:
                consumed.append(frame)
            if len(consumed) == 2:
                yield {
                    "type": "transcript",
                    "text": "Transactions keep related changes atomic.",
                    "utterance_id": "confirmed-fixture",
                }

        async def fake_tts(text):
            yield bytes(1024)

        def receive(socket, kind):
            for _ in range(100):
                event = socket.receive_json()
                if event["type"] == kind:
                    return event
            self.fail(f"Missing {kind} event")

        with patch.dict(
            os.environ,
            {
                "DEV_PROVIDERS": "0",
                "OPENAI_API_KEY": "fixture",
                "GNANI_STT_API_KEY": "fixture",
                "GNANI_TTS_API_KEY": "fixture",
            },
        ), patch("app.workflow.transcribe", new=fake_stt), patch(
            "app.workflow.synthesize", new=fake_tts
        ), patch(
            "app.workflow.interview_question",
            new=AsyncMock(return_value="How would you use transactions?"),
        ), patch(
            "app.workflow.generate_response",
            new=AsyncMock(return_value='{"assessments":[]}'),
        ):
            with TestClient(app) as browser:
                with browser.websocket_connect(
                    f"/interviews/{interview_id}/voice", headers=candidate
                ) as socket:
                    self.assertFalse(receive(socket, "restored")["audio_retained"])
                    socket.send_json({"type": "greeting_finished"})
                    receive(socket, "audio_complete")
                    socket.send_json({"type": "repeat_question"})
                    repeated = receive(socket, "question")
                    self.assertEqual(repeated["turn"], 0)
                    self.assertEqual(repeated["text"], "How would you use transactions?")
                    receive(socket, "audio_complete")
                    socket.send_json({"type": "playback_finished", "speech_id": repeated["speech_id"]})
                    for sequence in range(2):
                        socket.send_bytes(sequence.to_bytes(4, "little") + bytes(1024))
                        self.assertEqual(receive(socket, "ack")["sequence"], sequence)
                    socket.send_json({"type": "finish_answer"})
                    self.assertEqual(receive(socket, "question")["turn"], 1)
                    socket.send_json({"type": "end"})
                    receive(socket, "completed")
                self.assertEqual(app.state.voice_slots.active, 0)
        self.assertEqual(len(consumed), 2)
        self.assertNotIn("audio_segments", inspect(engine).get_table_names())
        with SessionLocal() as db:
            turn = db.scalar(select(Turn).where(Turn.interview_id == interview_id))
            self.assertEqual(turn.answer, "Transactions keep related changes atomic.")
            self.assertNotIn("ack", db.get(Runtime, interview_id).state)

    def test_voice_capacity_and_audio_frames_do_not_write_database(self):
        from contextlib import ExitStack
        from sqlalchemy import event
        from app.main import SessionLocal
        from app.models import CandidateProfile, Interview, Runtime, Session

        ids = []
        with SessionLocal() as db:
            for number in range(4):
                interview = Interview(
                    recruiter_id="development-company",
                    candidate_email="candidate@example.com",
                    role=f"Capacity fixture {number}",
                    interview_type="technical",
                    experience="Fresher",
                    description="APIs",
                    duration=10,
                    deadline=datetime.now(timezone.utc) + timedelta(days=1),
                    github_required=False,
                    sections=[{"name": "APIs", "minutes": 10, "marks": 100}],
                )
                db.add(interview)
                db.flush()
                ids.append(interview.id)
                db.add(
                    CandidateProfile(
                        interview_id=interview.id, resume_text="APIs", projects=[]
                    )
                )
                db.add(
                    Session(
                        interview_id=interview.id,
                        consent_version="3",
                        checkpoint={"recording": False},
                    )
                )
                db.add(
                    Runtime(
                        interview_id=interview.id,
                        state={
                            "elapsed": 0,
                            "turn": 0,
                            "question": "Saved question",
                            "question_turn": 0,
                        },
                    )
                )
            db.commit()

        writes = []

        def track(connection, cursor, statement, parameters, context, executemany):
            lowered = statement.lower().lstrip()
            if lowered.startswith(
                ("update interview_runtime", "insert into audio_segments")
            ):
                writes.append(lowered)

        with patch.dict(os.environ, {"DEV_PROVIDERS": "1"}), patch(
            "app.workflow.CHECKPOINT_SECONDS", 60
        ):
            with TestClient(app) as browser:
                with ExitStack() as stack:
                    sockets = [
                        stack.enter_context(
                            browser.websocket_connect(
                                f"/interviews/{id}/voice", headers=candidate
                            )
                        )
                        for id in ids[:3]
                    ]
                    for socket in sockets:
                        self.assertFalse(socket.receive_json()["audio_retained"])
                    self.assertEqual(app.state.voice_slots.active, 3)
                    with self.assertRaises(WebSocketDisconnect) as busy:
                        with browser.websocket_connect(
                            f"/interviews/{ids[3]}/voice", headers=candidate
                        ) as socket:
                            socket.receive_json()
                    self.assertEqual(busy.exception.code, 4429)
                    event.listen(engine, "before_cursor_execute", track)
                    try:
                        for sequence in range(64):
                            sockets[0].send_bytes(
                                sequence.to_bytes(4, "little") + bytes(1024)
                            )
                            while (receipt := sockets[0].receive_json())[
                                "type"
                            ] != "ack":
                                pass
                            self.assertEqual(receipt["sequence"], sequence)
                    finally:
                        event.remove(engine, "before_cursor_execute", track)
                    self.assertEqual(writes, [])
                self.assertEqual(app.state.voice_slots.active, 0)
                with browser.websocket_connect(
                    f"/interviews/{ids[3]}/voice", headers=candidate
                ) as socket:
                    self.assertEqual(socket.receive_json()["type"], "restored")
                self.assertEqual(app.state.voice_slots.active, 0)

    def test_readiness_and_cross_origin_preflight(self):
        with TestClient(app) as browser:
            self.assertEqual(
                browser.get("/ready").json(),
                {"status": "ready", "audio_recording": False},
            )
            origin = os.getenv("FRONTEND_URL", "http://localhost:3000")
            headers = {
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            }
            response = browser.options("/interviews", headers=headers)
            self.assertEqual(response.headers["access-control-allow-origin"], origin)
            self.assertEqual(
                response.headers["access-control-allow-credentials"], "true"
            )
            self.assertEqual(
                browser.options(
                    "/interviews",
                    headers={**headers, "Origin": "https://untrusted.example"},
                ).status_code,
                400,
            )
            with patch(
                "app.workflow.database_call",
                new=AsyncMock(side_effect=RuntimeError("database unavailable")),
            ):
                self.assertEqual(browser.get("/ready").status_code, 503)

    def _google_login(self, browser, google_subject, verified_email, **overrides):
        start = browser.get(
            "/auth/google", params={"role": "recruiter"}, follow_redirects=False
        )
        self.assertEqual(start.status_code, 307)
        values = parse_qs(urlsplit(start.headers["location"]).query)
        claims = {
            "sub": google_subject,
            "email": verified_email,
            "name": "Test Recruiter",
            "email_verified": True,
            "nonce": values["nonce"][0],
            **overrides,
        }
        exchange = AsyncMock()
        exchange.__aenter__.return_value = exchange
        exchange.post.return_value = httpx.Response(
            200, json={"id_token": "google-token-fixture"}
        )
        with patch("app.auth.httpx.AsyncClient", return_value=exchange), patch(
            "google.oauth2.id_token.verify_oauth2_token", return_value=claims
        ) as verify:
            response = browser.get(
                "/auth/callback",
                params={"code": "fixture-code", "state": values["state"][0]},
                follow_redirects=False,
            )
        verify.assert_called_once()
        self.assertEqual(verify.call_args.args[2], "fixture-google-client")
        self.assertEqual(verify.call_args.kwargs["clock_skew_in_seconds"], 60)
        return response

    def test_google_recruiter_self_service_preserves_private_workspace(self):
        from app.main import SessionLocal
        from app.models import Organisation
        from app.auth import digest

        subject_a, subject_b = str(uuid4()), str(uuid4())
        with patch.dict(
            os.environ,
            {
                "DEV_PROVIDERS": "1",
                "ALLOW_TEST_HEADERS": "0",
                "GOOGLE_CLIENT_ID": "fixture-google-client",
                "GOOGLE_CLIENT_SECRET": "fixture-secret",
            },
        ):
            with TestClient(app) as browser:
                response = self._google_login(
                    browser, subject_a, "first@same-company.example"
                )
                self.assertEqual(response.status_code, 307)
                self.assertTrue(
                    response.headers["location"].endswith("/recruiter/dashboard")
                )
                self.assertEqual(browser.get("/auth/me").json()["role"], "recruiter")
                settings = {
                    "role": "Operations Specialist",
                    "interview_type": "non-technical",
                    "experience": "Mid-Level",
                    "description": "Handle supplier delays and explain trade-offs.",
                    "duration": 5,
                }
                plan = browser.post("/blueprints", json=settings)
                self.assertEqual(plan.status_code, 200)
                created = browser.post(
                    "/interviews",
                    json={
                        **settings,
                        "candidate_email": "candidate@example.com",
                        "deadline": (
                            datetime.now(timezone.utc) + timedelta(days=1)
                        ).isoformat(),
                        "sections": plan.json()["sections"],
                    },
                )
                self.assertEqual(created.status_code, 201)
                interview_id = created.json()["id"]
                self.assertIn(
                    interview_id,
                    {item["id"] for item in browser.get("/interviews").json()},
                )
                self.assertEqual(
                    self._google_login(
                        browser, subject_b, "second@same-company.example"
                    ).status_code,
                    307,
                )
                self.assertNotIn(
                    interview_id,
                    {item["id"] for item in browser.get("/interviews").json()},
                )
                self.assertEqual(
                    browser.get(f"/interviews/{interview_id}/invitation").status_code,
                    404,
                )
                self.assertEqual(
                    browser.get(f"/reports/{interview_id}").status_code, 404
                )
                # Google's stable subject retains the original workspace even
                # if the verified email or profile name changes on a later login.
                self.assertEqual(
                    self._google_login(
                        browser, subject_a, "renamed@same-company.example"
                    ).status_code,
                    307,
                )
                self.assertIn(
                    interview_id,
                    {item["id"] for item in browser.get("/interviews").json()},
                )
                with SessionLocal() as db:
                    self.assertIsNotNone(
                        db.get(Organisation, "google:" + digest(subject_a))
                    )
                    self.assertIsNotNone(
                        db.get(Organisation, "google:" + digest(subject_b))
                    )

    def test_google_recruiter_rejects_unverified_or_incomplete_identity(self):
        with patch.dict(
            os.environ,
            {
                "DEV_PROVIDERS": "1",
                "ALLOW_TEST_HEADERS": "0",
                "GOOGLE_CLIENT_ID": "fixture-google-client",
                "GOOGLE_CLIENT_SECRET": "fixture-secret",
            },
        ):
            for overrides in (
                {"email_verified": False},
                {"nonce": "wrong-nonce"},
                {"sub": ""},
                {"email": ""},
            ):
                with self.subTest(overrides=overrides), TestClient(app) as browser:
                    response = self._google_login(
                        browser, str(uuid4()), "unverified@company.example", **overrides
                    )
                    self.assertEqual(response.status_code, 400)
                    self.assertEqual(browser.get("/auth/me").status_code, 401)

    def test_configured_recruiter_team_can_still_share_workspace(self):
        import json
        from fastapi import FastAPI
        from app.auth import digest, install_auth
        from app.main import SessionLocal
        from app.models import LoginSession, Organisation

        team_id = "team-" + str(uuid4())
        settings = {
            "GOOGLE_CLIENT_ID": "fixture-google-client",
            "GOOGLE_CLIENT_SECRET": "fixture-secret",
            "RECRUITER_MEMBERSHIPS": json.dumps(
                {"first@shared.example": team_id, "second@shared.example": team_id}
            ),
            "ORGANISATIONS": json.dumps({team_id: "Configured company"}),
        }
        with patch.dict(os.environ, settings):
            team_app = FastAPI()
            install_auth(team_app, SessionLocal)
            with TestClient(team_app) as browser:
                for email in ("first@shared.example", "second@shared.example"):
                    self.assertEqual(
                        self._google_login(browser, str(uuid4()), email).status_code,
                        307,
                    )
                    token = browser.cookies.get("elevatebox_session")
                    with SessionLocal() as db:
                        self.assertEqual(
                            db.get(LoginSession, digest(token)).organisation, team_id
                        )
                        self.assertEqual(
                            db.get(Organisation, team_id).name, "Configured company"
                        )

    def test_server_timer_enforces_budget(self):
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session, Runtime
        from sqlalchemy import select

        with patch.dict(os.environ, {"DEV_PROVIDERS": "1", "ALLOW_TEST_HEADERS": "0"}):
            with TestClient(app) as browser:
                browser.post(
                    "/auth/development", json={"role": "candidate"}
                ).raise_for_status()
                with SessionLocal() as db:
                    interview = Interview(
                        recruiter_id="development-company",
                        candidate_email="candidate@example.com",
                        role="Timed role",
                        interview_type="technical",
                        experience="Fresher",
                        description="Timer fixture",
                        duration=5,
                        deadline=datetime.now(timezone.utc) + timedelta(days=1),
                        github_required=False,
                        sections=[{"name": "Domain", "minutes": 5, "marks": 100}],
                    )
                    db.add(interview)
                    db.flush()
                    interview_id = interview.id
                    db.add(
                        CandidateProfile(
                            interview_id=interview_id,
                            resume_text="Timer fixture",
                            projects=[],
                        )
                    )
                    db.add(
                        Session(
                            interview_id=interview_id,
                            consent_version="2",
                            checkpoint={},
                        )
                    )
                    db.add(
                        Runtime(
                            interview_id=interview_id,
                            state={
                                "elapsed": 299.5,
                                "turn": 0,
                                "question": "Saved question",
                                "question_turn": 0,
                                "section": 0,
                                "phase": "LISTENING",
                                "has_introduced": True,
                                "ack": -1,
                            },
                        )
                    )
                    db.commit()
                with browser.websocket_connect(
                    f"/interviews/{interview_id}/voice"
                ) as ws:
                    self.assertEqual(ws.receive_json()["type"], "restored")
                    ws.send_json({"type": "fullscreen_pause"})
                    paused_first = receive(ws, "timer")
                    paused_second = receive(ws, "timer")
                    self.assertEqual(paused_first["remaining"], paused_second["remaining"])
                    self.assertEqual(paused_first["topic_elapsed"], paused_second["topic_elapsed"])
                    ws.send_json({"type": "fullscreen_resume"})
                    while True:
                        event = ws.receive_json()
                        if event["type"] == "closing":
                            ws.send_json({"type": "playback_finished"})
                        if event["type"] == "completed":
                            break
                with SessionLocal() as db:
                    self.assertEqual(
                        db.get(Interview, interview_id).status, "completed"
                    )
                    self.assertGreaterEqual(
                        db.get(Runtime, interview_id).state["elapsed"], 285
                    )

    def test_topic_expiry_advances_after_silence(self):
        from app.main import SessionLocal
        from app.models import Interview, CandidateProfile, Session, Runtime

        with patch.dict(os.environ, {"DEV_PROVIDERS": "1", "ALLOW_TEST_HEADERS": "0"}):
            with TestClient(app) as browser:
                browser.post("/auth/development", json={"role": "candidate"}).raise_for_status()
                with SessionLocal() as db:
                    interview = Interview(
                        recruiter_id="development-company",
                        candidate_email="candidate@example.com",
                        role="Timed role", interview_type="technical", experience="Fresher",
                        description="Topic fixture", duration=5,
                        deadline=datetime.now(timezone.utc) + timedelta(days=1),
                        github_required=False,
                        sections=[
                            {"name": "First", "minutes": 1, "allotted_seconds": 45, "marks": 0, "max_follow_ups": 0},
                            {"name": "Second", "minutes": 4, "allotted_seconds": 255, "marks": 100, "max_follow_ups": 0},
                        ],
                    )
                    db.add(interview)
                    db.flush()
                    interview_id = interview.id
                    db.add(CandidateProfile(interview_id=interview_id, resume_text="Fixture", projects=[]))
                    db.add(Session(interview_id=interview_id, consent_version="3", checkpoint={}))
                    db.add(Runtime(interview_id=interview_id, state={
                        "elapsed": 45, "turn": 0, "question": "First question?",
                        "question_turn": 0, "section": 0, "topic_index": 0,
                        "topic_elapsed": 45, "phase": "LISTENING", "has_introduced": True,
                        "ack": -1,
                    }))
                    db.commit()
                with browser.websocket_connect(f"/interviews/{interview_id}/voice") as ws:
                    self.assertEqual(ws.receive_json()["type"], "restored")
                    while True:
                        event = ws.receive_json()
                        if event["type"] == "question":
                            self.assertEqual(event["question_number"], 2)
                            self.assertEqual(event["section"], "Second")
                            break
                    ws.send_json({"type": "end"})
                    receive(ws, "completed")

    def test_types_duration_options_idempotency_and_github_selection(self):
        from uuid import uuid4

        with patch.dict(os.environ, {"DEV_PROVIDERS": "1"}):
            for kind in ("technical", "non-technical"):
                for duration in (5, 10, 15, 20, 30):
                    settings = {
                        "role": "Role specialist",
                        "interview_type": kind,
                        "experience": "Mid-Level",
                        "description": "Practical role experience",
                        "duration": duration,
                    }
                    plan = client.post("/blueprints", headers=recruiter, json=settings)
                    self.assertEqual(plan.status_code, 200)
                    self.assertEqual(
                        sum(section["minutes"] for section in plan.json()["sections"]),
                        duration,
                    )
                    self.assertEqual(
                        sum(section["marks"] for section in plan.json()["sections"]),
                        100,
                    )
            self.assertEqual(
                client.post(
                    "/blueprints",
                    headers=recruiter,
                    json={**settings, "github_required": True},
                ).status_code,
                422,
            )
            settings = {
                **settings,
                "interview_type": "technical",
                "github_required": True,
            }
            plan = client.post("/blueprints", headers=recruiter, json=settings).json()
            body = {
                **settings,
                "candidate_email": "candidate@example.com",
                "deadline": (
                    datetime.now(timezone.utc) + timedelta(days=1)
                ).isoformat(),
                "sections": plan["sections"],
            }
            headers = {**recruiter, "Idempotency-Key": str(uuid4())}
            first = client.post("/interviews", headers=headers, json=body)
            second = client.post("/interviews", headers=headers, json=body)
            self.assertEqual(first.json()["id"], second.json()["id"])
            interview_id = first.json()["id"]
            with patch(
                "app.main.extract_pdf", new=AsyncMock(return_value="Resume projects")
            ):
                self.assertEqual(
                    client.post(
                        f"/interviews/{interview_id}/resume",
                        headers=candidate,
                        files={"file": ("resume.pdf", b"fixture", "application/pdf")},
                    ).status_code,
                    200,
                )
            self.assertEqual(
                client.get(
                    f"/interviews/{interview_id}/repositories",
                    headers=candidate,
                    params={"url": "https://example.com/private"},
                ).status_code,
                422,
            )
            available = {
                "username": "example",
                "repositories": [{"name": "one"}, {"name": "two"}],
            }
            with patch(
                "app.main.repositories", new=AsyncMock(return_value=available)
            ), patch(
                "app.github.project_sources",
                new=AsyncMock(
                    return_value=[{"repository": "one", "revision": "fixture"}]
                ),
            ):
                url = f"/interviews/{interview_id}/projects"
                self.assertEqual(
                    client.put(
                        url,
                        headers=candidate,
                        json={
                            "github_url": "https://github.com/example",
                            "projects": ["one"],
                        },
                    ).status_code,
                    422,
                )
                self.assertEqual(
                    client.put(
                        url,
                        headers=candidate,
                        json={
                            "github_url": "https://github.com/example",
                            "projects": ["one", "two"],
                        },
                    ).status_code,
                    200,
                )
            saved_profile = client.get(
                f"/interviews/{interview_id}", headers=candidate
            ).json()
            self.assertEqual(saved_profile["github_url"], "https://github.com/example")
            self.assertEqual(saved_profile["selected_projects"], ["one", "two"])
            self.assertTrue(saved_profile["projects_ready"])
            self.assertEqual(
                client.post(
                    f"/interviews/{interview_id}/consent",
                    headers=candidate,
                    json={"agreed": True, "ai_acknowledged": True},
                ).status_code,
                200,
            )

    def test_complete_cookie_authenticated_flow_and_recovery(self):
        from pypdf import PdfWriter
        from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
        from app.main import SessionLocal
        from app.workflow import evaluate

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
            b"BT /F1 12 Tf 10 250 Td (I built an API with PostgreSQL.) Tj ET"
        )
        page[NameObject("/Contents")] = content
        pdf = BytesIO()
        writer.write(pdf)
        with patch.dict(os.environ, {"DEV_PROVIDERS": "1", "ALLOW_TEST_HEADERS": "0"}):
            with TestClient(app) as browser:
                self.assertEqual(browser.get("/interviews").status_code, 401)
                self.assertEqual(
                    browser.post(
                        "/auth/development", json={"role": "recruiter"}
                    ).status_code,
                    200,
                )
                self.assertEqual(browser.get("/auth/me").json()["role"], "recruiter")
                parsed = browser.post(
                    "/documents/pdf",
                    files={"file": ("job.pdf", pdf.getvalue(), "application/pdf")},
                )
                self.assertIn("PostgreSQL", parsed.json()["text"])
                settings = {
                    "role": "Backend Developer",
                    "interview_type": "technical",
                    "experience": "Fresher",
                    "description": parsed.json()["text"],
                    "duration": 5,
                }
                blueprint = browser.post("/blueprints", json=settings).json()
                created = browser.post(
                    "/interviews",
                    json={
                        **settings,
                        "deadline": (
                            datetime.now(timezone.utc) + timedelta(days=1)
                        ).isoformat(),
                        "candidate_email": "candidate@example.com",
                        "sections": blueprint["sections"],
                    },
                )
                self.assertEqual(created.status_code, 201, created.text)
                interview_id = created.json()["id"]
                token = created.json()["development_link"].split("invitation=")[1]
                browser.post("/auth/development", json={"role": "candidate"})
                self.assertEqual(
                    browser.post(
                        "/invitations/redeem", json={"token": token}
                    ).status_code,
                    200,
                )
                self.assertEqual(
                    browser.get("/reports/" + interview_id).status_code, 404
                )
                self.assertEqual(
                    browser.post(
                        f"/interviews/{interview_id}/consent",
                        json={"agreed": True, "ai_acknowledged": True},
                    ).status_code,
                    409,
                )
                uploaded = browser.post(
                    f"/interviews/{interview_id}/resume",
                    files={"file": ("resume.pdf", pdf.getvalue(), "application/pdf")},
                )
                self.assertEqual(uploaded.status_code, 200, uploaded.text)
                self.assertEqual(
                    browser.post(
                        f"/interviews/{interview_id}/consent",
                        json={"agreed": True, "ai_acknowledged": True},
                    ).status_code,
                    200,
                )
                with browser.websocket_connect(
                    f"/interviews/{interview_id}/voice"
                ) as ws:
                    restored = ws.receive_json()
                    self.assertEqual(restored["type"], "restored")
                    ws.send_json({"type": "greeting_finished"})
                    event = ws.receive_json()
                    self.assertEqual(event["type"], "thinking")
                    question = ws.receive_json()
                    self.assertEqual(question["type"], "question")
                    ws.send_json({"type": "playback_finished", "speech_id": question["speech_id"]})
                    with self.assertRaises(WebSocketDisconnect):
                        with browser.websocket_connect(
                            f"/interviews/{interview_id}/voice"
                        ) as duplicate:
                            duplicate.receive_json()
                    ws.send_bytes((0).to_bytes(4, "little") + bytes(1024))
                    self.assertEqual(receive(ws, "ack")["sequence"], 0)
                with browser.websocket_connect(
                    f"/interviews/{interview_id}/voice"
                ) as ws:
                    restored = ws.receive_json()
                    self.assertEqual(restored["ack"], -1)
                    self.assertTrue(restored["audio_sequence_reset"])
                    self.assertFalse(restored["audio_retained"])
                    self.assertEqual(restored["question"], question["text"])
                    ws.send_bytes((0).to_bytes(4, "little") + bytes(1024))
                    self.assertEqual(receive(ws, "ack")["sequence"], 0)
                    ws.send_json(
                        {
                            "type": "dev_answer",
                            "text": "I used PostgreSQL transactions to keep updates atomic.",
                        }
                    )
                    while ws.receive_json()["type"] != "question":
                        pass
                    ws.send_json({"type": "end"})
                    while ws.receive_json()["type"] != "completed":
                        pass
                asyncio.run(evaluate(interview_id, SessionLocal))
                browser.post("/auth/development", json={"role": "recruiter"})
                report = browser.get("/reports/" + interview_id).json()
                self.assertEqual(report["status"], "ready")
                self.assertEqual(len(report["evidence"]), 1)
                self.assertIsNone(report["score"]["assessed_score_percent"])
                self.assertEqual(
                    browser.get("/reports/" + interview_id + "/audio").status_code, 404
                )
                self.assertEqual(
                    browser.get("/reports/" + interview_id + "/audio-url").status_code,
                    404,
                )
                self.assertEqual(
                    browser.get(
                        "/media/" + interview_id + "?expires=0&signature=invalid"
                    ).status_code,
                    404,
                )
                from sqlalchemy import inspect

                self.assertNotIn("audio_segments", inspect(engine).get_table_names())
                self.assertIn("elapsed_seconds", report["evidence"][0])
                self.assertNotIn("audio_start", report["evidence"][0])
                self.assertEqual(
                    browser.post(
                        "/reports/" + interview_id + "/decision",
                        json={"decision": "proceed"},
                    ).status_code,
                    200,
                )
                self.assertEqual(
                    browser.get("/reports/" + interview_id).json()["decision"],
                    "proceed",
                )
                self.assertEqual(browser.post("/auth/logout").status_code, 200)
                self.assertEqual(browser.get("/interviews").status_code, 401)
                from sqlalchemy import select
                from app.models import Turn

                with SessionLocal() as db:
                    turn = db.scalar(
                        select(Turn).where(Turn.interview_id == interview_id)
                    )
                    turn.section = 1
                    turn_id = turn.id
                    db.commit()
                extracted = {
                    "assessments": [
                        {
                            "concept_index": 0,
                            "status": "demonstrated",
                            "turn_id": turn_id,
                            "excerpt": "PostgreSQL transactions",
                            "explanation": "Exact evidence",
                        },
                        {
                            "concept_index": 1,
                            "status": "demonstrated",
                            "turn_id": turn_id,
                            "excerpt": "A fabricated quote",
                        },
                    ]
                }
                import json

                with patch.dict(os.environ, {"DEV_PROVIDERS": "0"}), patch(
                    "app.workflow.generate_response",
                    new=AsyncMock(return_value=json.dumps(extracted)),
                ):
                    asyncio.run(evaluate(interview_id, SessionLocal))
                from app.models import Report

                with SessionLocal() as db:
                    verified = db.get(Report, interview_id).data
                    self.assertEqual(verified["score"]["earned"], 40)
                    self.assertEqual(verified["score"]["coverage_percent"], 40)
                    self.assertEqual(
                        verified["concepts"][1]["status"], "insufficient_evidence"
                    )

    def test_blueprint_validation_and_assignment_isolation(self):
        request = {
            "role": "Backend developer",
            "interview_type": "technical",
            "experience": "Mid-Level",
            "description": "Build APIs",
            "duration": 5,
        }
        generated = '{"sections":[{"name":"Introduction","minutes":1,"marks":0},{"name":"APIs","minutes":3,"marks":100,"concepts":[{"name":"API trade-offs","marks":100,"critical":true}]},{"name":"Closing","minutes":1,"marks":0}]}'
        with patch("app.main.generate_response", new=AsyncMock(return_value=generated)):
            response = client.post("/blueprints", headers=recruiter, json=request)
        self.assertEqual(response.status_code, 200)
        payload = {
            **request,
            "candidate_email": "candidate@example.com",
            "deadline": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
            "sections": response.json()["sections"],
        }
        created = client.post("/interviews", headers=recruiter, json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        self.assertEqual(created.json()["delivery"], "pending")
        interview_id = created.json()["id"]
        visible = client.get("/interviews", headers=candidate).json()
        self.assertTrue(any(item["id"] == interview_id for item in visible))
        wrong_user = {"x-dev-user": "other@example.com", "x-dev-role": "candidate"}
        self.assertEqual(
            client.post(
                f"/interviews/{interview_id}/consent",
                headers=wrong_user,
                json={"agreed": True, "ai_acknowledged": True},
            ).status_code,
            404,
        )
        self.assertEqual(
            client.post(
                f"/interviews/{interview_id}/consent",
                headers=candidate,
                json={"agreed": True, "ai_acknowledged": True},
            ).status_code,
            409,
        )
        self.assertEqual(
            client.post(
                f"/interviews/{interview_id}/resume",
                headers=wrong_user,
                files={"file": ("resume.pdf", b"invalid", "application/pdf")},
            ).status_code,
            404,
        )
        self.assertEqual(
            client.post(
                f"/interviews/{interview_id}/resume",
                headers=candidate,
                files={"file": ("resume.pdf", b"invalid", "application/pdf")},
            ).status_code,
            422,
        )
        with patch(
            "app.main.extract_pdf", new=AsyncMock(return_value="Work experience")
        ):
            upload = client.post(
                f"/interviews/{interview_id}/resume",
                headers=candidate,
                files={"file": ("resume.pdf", b"example", "application/pdf")},
            )
        self.assertEqual(upload.status_code, 200)
        self.assertEqual(
            client.post(
                f"/interviews/{interview_id}/consent",
                headers=candidate,
                json={"agreed": False, "ai_acknowledged": True},
            ).status_code,
            422,
        )
        consent = client.post(
            f"/interviews/{interview_id}/consent",
            headers=candidate,
            json={"agreed": True, "ai_acknowledged": True},
        )
        self.assertEqual(consent.status_code, 200)
        repeated = client.post(
            f"/interviews/{interview_id}/consent",
            headers=candidate,
            json={"agreed": True, "ai_acknowledged": True},
        )
        self.assertEqual(consent.json()["session_id"], repeated.json()["session_id"])

    def test_generated_plan_failure_keeps_valid_template(self):
        request = {
            "role": "HR",
            "interview_type": "non-technical",
            "experience": "Senior",
            "description": "People operations",
            "duration": 5,
        }
        with patch(
            "app.main.generate_response", new=AsyncMock(return_value='{"sections":[]}')
        ) as generate:
            response = client.post("/blueprints", headers=recruiter, json=request)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "template")
        self.assertEqual(sum(section["minutes"] for section in response.json()["sections"]), 5)
        self.assertEqual(sum(section["marks"] for section in response.json()["sections"]), 100)
        self.assertLessEqual(generate.await_count, 2)
        corrected = '{"sections":[{"name":"Introduction","minutes":1,"marks":0},{"name":"People operations","minutes":3,"marks":100,"concepts":[{"name":"Practical reasoning","marks":100}]},{"name":"Closing","minutes":1,"marks":0}]}'
        with patch(
            "app.main.generate_response",
            new=AsyncMock(return_value=corrected),
        ) as generate:
            response = client.post("/blueprints", headers=recruiter, json={**request,"role":"HR lead"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(generate.await_count, 1)
        self.assertEqual(response.json()["sections"][1]["name"], "People operations")
        self.assertNotIn("planned_questions", generate.await_args.args[0])

    def test_blueprint_stream_and_recruiter_detail_are_scoped(self):
        import json
        from app.main import SessionLocal
        from app.models import Interview, Report
        with patch.dict(os.environ,{"DEV_PROVIDERS":"1"}):
            request = {"role":"Scoped wizard API", "interview_type":"technical", "experience":"Fresher", "description":"Build reliable APIs", "duration":15}
            streamed = client.post("/blueprints/stream",headers=recruiter,json=request)
            self.assertEqual(streamed.status_code,200,streamed.text)
            self.assertIn("text/event-stream",streamed.headers["content-type"])
            events=[json.loads(block[6:]) for block in streamed.text.strip().split("\n\n")]
            self.assertEqual(events[0]["type"],"template")
            sections=events[-1]["sections"]
            created=client.post("/interviews",headers=recruiter,json={**request,"sections":sections,"candidate_email":"wizard@example.com","deadline":(datetime.now(timezone.utc)+timedelta(days=3)).isoformat()})
            self.assertEqual(created.status_code,201,created.text)
            interview_id=created.json()["id"]
            detail=client.get(f"/recruiter/interviews/{interview_id}",headers=recruiter)
            self.assertEqual(detail.status_code,200)
            self.assertEqual(detail.json()["sections"],[{"allotted_seconds":None,**section} for section in sections])
            self.assertEqual(client.get(f"/recruiter/interviews/{interview_id}",headers=candidate).status_code,403)
            self.assertEqual(client.get(f"/recruiter/interviews/{interview_id}",headers={"x-dev-user":"other-company","x-dev-role":"recruiter"}).status_code,404)
            self.assertEqual(client.post("/blueprints/stream",headers=candidate,json=request).status_code,403)
            with SessionLocal() as db:
                db.get(Interview,interview_id).status="completed"
                db.add(Report(interview_id=interview_id,status="ready",data={"candidate_name":"Wizard Candidate"}))
                db.commit()
            listed=next(row for row in client.get("/interviews",headers=recruiter).json() if row["id"]==interview_id)
            self.assertTrue(listed["report_ready"])
            self.assertEqual(listed["candidate_name"],"Wizard Candidate")
            self.assertIsNone(listed["decision"])


def tearDownModule():
    engine.dispose()
    os.unlink(database.name)
