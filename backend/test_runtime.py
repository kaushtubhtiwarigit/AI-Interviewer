import asyncio
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from alembic import command
from alembic.config import Config
from fastapi import HTTPException
from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.orm import sessionmaker

from app.config import database_url, validate_configuration
from app.models import Base, CandidateProfile, Interview, Report, Runtime, Session, Turn
from app.runtime import VoiceSlots, VoiceStore, database_call


class VoiceRuntimeTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.engine = create_engine(
            "sqlite:///" + str(Path(self.directory.name) / "voice.db")
        )
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine, expire_on_commit=False)
        self.store = VoiceStore(self.sessions)
        with self.sessions() as db:
            interview = Interview(
                recruiter_id="test-team",
                candidate_email="candidate@example.com",
                role="Developer",
                interview_type="technical",
                experience="Fresher",
                description="Explain APIs",
                duration=10,
                deadline=datetime.now(timezone.utc) + timedelta(days=1),
                github_required=False,
                sections=[{"name": "APIs", "minutes": 10, "marks": 100}],
            )
            db.add(interview)
            db.flush()
            self.interview_id = interview.id
            db.add(
                CandidateProfile(
                    interview_id=interview.id, resume_text="API experience", projects=[]
                )
            )
            db.add(
                Session(
                    interview_id=interview.id,
                    consent_version="3",
                    checkpoint={"recording": False},
                )
            )
            db.commit()

    def tearDown(self):
        self.engine.dispose()
        self.directory.cleanup()

    def test_admission_is_bounded_and_released(self):
        slots = VoiceSlots(3)
        for owner in ("a", "b", "c"):
            self.assertTrue(slots.acquire(owner))
        self.assertFalse(slots.acquire("d"))
        slots.release("b")
        slots.release("b")
        self.assertTrue(slots.acquire("d"))
        self.assertEqual(slots.active, 3)

    def test_concurrent_claims_have_one_owner_and_recovery_keeps_only_text(self):
        def claim(owner):
            try:
                return owner, self.store.claim(
                    self.interview_id,
                    ("candidate@example.com", "candidate"),
                    owner,
                    "Candidate",
                )
            except HTTPException as exc:
                return owner, exc.status_code

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(claim, ("first", "second")))
        winners = [
            (owner, result) for owner, result in results if isinstance(result, tuple)
        ]
        self.assertEqual(len(winners), 1)
        self.assertEqual(sum(result == 409 for _, result in results), 1)
        owner, (state, _, _, _) = winners[0]
        state.update(question="How do transactions work?", question_turn=0, elapsed=12)
        self.store.checkpoint(self.interview_id, owner, state)
        updated = {**state, "turn": 1, "answer_start": 12}
        self.store.answer(
            self.interview_id, owner, state, updated, "They make related writes atomic."
        )
        self.store.release(self.interview_id, owner, updated)
        recovered, _, _, _ = self.store.claim(
            self.interview_id,
            ("candidate@example.com", "candidate"),
            "new-owner",
            "Candidate",
        )
        self.assertEqual(recovered["turn"], 1)
        self.assertNotIn("ack", recovered)
        self.assertEqual(
            self.store.history(self.interview_id)[0]["answer"],
            "They make related writes atomic.",
        )
        self.assertNotIn("audio_segments", inspect(self.engine).get_table_names())
        with self.assertRaises(RuntimeError):
            self.store.checkpoint(self.interview_id, owner, state)
        self.store.finish(self.interview_id, "new-owner", recovered)
        with self.sessions() as db:
            self.assertEqual(db.get(Interview, self.interview_id).status, "completed")
            self.assertEqual(db.get(Report, self.interview_id).status, "pending")
            self.assertEqual(db.scalar(select(Turn)).elapsed_seconds, 0)

    def test_cancelled_database_write_finishes_before_releasing_ownership(self):
        started, proceed = threading.Event(), threading.Event()

        def transaction():
            started.set()
            if not proceed.wait(5):
                raise TimeoutError("Test transaction was not released")
            return "committed"

        async def check():
            task = asyncio.create_task(database_call(transaction))
            await asyncio.to_thread(started.wait, 5)
            task.cancel()
            await asyncio.sleep(0)
            self.assertFalse(task.done())
            proceed.set()
            with self.assertRaises(asyncio.CancelledError):
                await task

        asyncio.run(check())


class RecordingMigrationTest(unittest.TestCase):
    def test_development_column_upgrade_preserves_existing_data(self):
        from app.schema import upgrade_development_schema
        engine = create_engine("sqlite://")
        with engine.begin() as db:
            db.execute(text("CREATE TABLE turns (id TEXT, audio_start FLOAT, answer TEXT)"))
            db.execute(text("INSERT INTO turns VALUES ('turn', 12.5, 'Confirmed answer')"))
            db.execute(text("CREATE TABLE legacy_data (value TEXT)"))
            db.execute(text("INSERT INTO legacy_data VALUES ('preserved')"))
        upgrade_development_schema(engine)
        upgrade_development_schema(engine)
        with engine.connect() as db:
            self.assertEqual(db.execute(text("SELECT elapsed_seconds, answer FROM turns")).one(), (12.5, "Confirmed answer"))
            self.assertEqual(db.execute(text("SELECT value FROM legacy_data")).scalar(), "preserved")
        engine.dispose()

    def test_upgrade_removes_legacy_audio_and_preserves_transcripts(self):
        with tempfile.TemporaryDirectory() as directory:
            url = "sqlite:///" + str(Path(directory) / "migration.db")
            config = Config(str(Path(__file__).parent / "alembic.ini"))
            config.set_main_option(
                "script_location", str(Path(__file__).parent / "migrations")
            )
            with patch.dict(os.environ, {"DATABASE_URL": url, "DATABASE_URL_UNPOOLED": url}):
                command.upgrade(config, "5e13592700f8")
                engine = create_engine(url)
                sessions = sessionmaker(bind=engine)
                with sessions() as db:
                    interview = Interview(
                        recruiter_id="team",
                        candidate_email="candidate@example.com",
                        role="Developer",
                        interview_type="technical",
                        experience="Fresher",
                        description="APIs",
                        duration=10,
                        deadline=datetime.now(timezone.utc) + timedelta(days=1),
                        github_required=False,
                        sections=[],
                    )
                    db.add(interview)
                    db.flush()
                    interview_id = interview.id
                    db.execute(
                        text(
                            "INSERT INTO audio_segments (interview_id, sequence, pcm) VALUES (:id, 0, :pcm)"
                        ),
                        {"id": interview_id, "pcm": b"synthetic-private-audio"},
                    )
                    db.execute(
                        text(
                            "INSERT INTO turns (id, interview_id, sequence, question, answer, section, audio_start) VALUES ('turn', :id, 0, 'Question', 'Saved answer', 0, 12.5)"
                        ),
                        {"id": interview_id},
                    )
                    db.commit()
                command.upgrade(config, "head")
                self.assertNotIn("audio_segments", inspect(engine).get_table_names())
                with sessions() as db:
                    turn = db.get(Turn, "turn")
                    self.assertEqual(
                        (turn.answer, turn.elapsed_seconds), ("Saved answer", 12.5)
                    )
                command.check(config)
                command.downgrade(config, "5e13592700f8")
                with engine.connect() as connection:
                    self.assertEqual(
                        connection.scalar(text("SELECT count(*) FROM audio_segments")),
                        0,
                    )
                command.upgrade(config, "head")
                engine.dispose()


class DeploymentConfigurationTest(unittest.TestCase):
    def test_migrations_use_direct_neon_url_without_changing_application_pool(self):
        with patch.dict(os.environ, {
            "DATABASE_URL": "postgresql://user:example@db-pooler.example.com/interviews?sslmode=require",
            "DATABASE_URL_UNPOOLED": "postgresql://user:example@db.example.com/interviews?sslmode=require",
        }):
            self.assertEqual(database_url().host, "db-pooler.example.com")
            self.assertEqual(database_url(for_migrations=True).host, "db.example.com")
            self.assertEqual(database_url(for_migrations=True).drivername, "postgresql+psycopg")
            with patch.dict(os.environ, {"DATABASE_URL_UNPOOLED": ""}):
                self.assertEqual(database_url(for_migrations=True), database_url())

    def test_neon_urls_use_installed_psycopg_driver(self):
        with patch.dict(
            os.environ,
            {
                "DATABASE_URL": "postgresql://user:example@db.example.com/interviews?sslmode=require"
            },
        ):
            url = database_url()
            self.assertEqual(url.drivername, "postgresql+psycopg")
            self.assertEqual(url.query["sslmode"], "require")

    def test_production_requires_https_and_the_exact_oauth_callback(self):
        settings = {
            "ELEVATEBOX_MODE": "production",
            "DEV_PROVIDERS": "0",
            "DATABASE_URL": "postgresql://user:example@db.example.com/interviews?sslmode=require",
            "FRONTEND_URL": "https://example.com/",
            "BACKEND_URL": "https://api.example.com/",
            "GOOGLE_REDIRECT_URI": "https://api.example.com/auth/callback",
        }
        with patch.dict(os.environ, settings):
            validate_configuration()
            self.assertEqual(os.environ["FRONTEND_URL"], "https://example.com")
            with patch.dict(os.environ, {"FRONTEND_URL": "http://example.com"}):
                with self.assertRaisesRegex(RuntimeError, "HTTPS origin"):
                    validate_configuration()
            with patch.dict(
                os.environ,
                {"GOOGLE_REDIRECT_URI": "https://other.example.com/auth/callback"},
            ):
                with self.assertRaisesRegex(RuntimeError, "GOOGLE_REDIRECT_URI"):
                    validate_configuration()
