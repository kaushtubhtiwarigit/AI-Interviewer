from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import (
    JSON,
    DateTime,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def now():
    return datetime.now(timezone.utc)


def new_id():
    return str(uuid4())


class Base(DeclarativeBase):
    pass


class Organisation(Base):
    __tablename__ = "organisations"
    id: Mapped[str] = mapped_column(String(200), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))


class Interview(Base):
    __tablename__ = "interviews"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    recruiter_id: Mapped[str] = mapped_column(String(200), index=True)
    candidate_email: Mapped[str] = mapped_column(String(320), index=True)
    role: Mapped[str] = mapped_column(String(200))
    interview_type: Mapped[str] = mapped_column(String(20))
    experience: Mapped[str] = mapped_column(String(20))
    description: Mapped[str] = mapped_column(Text)
    duration: Mapped[int]
    deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    github_required: Mapped[bool]
    sections: Mapped[list] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(30), default="invited")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Session(Base):
    __tablename__ = "interview_sessions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id"), unique=True, index=True
    )
    consent_version: Mapped[str] = mapped_column(String(30))
    consented_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    checkpoint: Mapped[dict] = mapped_column(JSON, default=dict)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, onupdate=now
    )


class CandidateProfile(Base):
    __tablename__ = "candidate_profiles"
    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id"), primary_key=True
    )
    resume_text: Mapped[str] = mapped_column(Text)
    github_username: Mapped[str | None] = mapped_column(String(39), nullable=True)
    projects: Mapped[list] = mapped_column(JSON, default=list)


class LoginSession(Base):
    __tablename__ = "login_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(320))
    role: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(200))
    organisation: Mapped[str | None] = mapped_column(String(200), nullable=True)
    expires: Mapped[float]


class OAuthAttempt(Base):
    __tablename__ = "oauth_attempts"
    state: Mapped[str] = mapped_column(String(100), primary_key=True)
    nonce: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20))
    expires: Mapped[float]


class Invitation(Base):
    __tablename__ = "invitations"
    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id"), primary_key=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    link: Mapped[str] = mapped_column(Text)
    delivery: Mapped[str] = mapped_column(String(30), default="pending")
    attempts: Mapped[int] = mapped_column(default=0)


class Runtime(Base):
    __tablename__ = "interview_runtime"
    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id"), primary_key=True
    )
    state: Mapped[dict] = mapped_column(JSON, default=dict)
    owner: Mapped[str | None] = mapped_column(String(36), nullable=True)
    lease_until: Mapped[float] = mapped_column(default=0.0)


class Turn(Base):
    __tablename__ = "turns"
    __table_args__ = (UniqueConstraint("interview_id", "sequence"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    interview_id: Mapped[str] = mapped_column(ForeignKey("interviews.id"), index=True)
    sequence: Mapped[int]
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
    section: Mapped[int]
    elapsed_seconds: Mapped[float]


class Report(Base):
    __tablename__ = "reports"
    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id"), primary_key=True
    )
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    decision: Mapped[str | None] = mapped_column(String(30), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[str] = mapped_column(String(20), default="pending")
    attempts: Mapped[int] = mapped_column(default=0)


class ProjectContext(Base):
    __tablename__ = "project_context"
    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id"), primary_key=True
    )
    sources: Mapped[list] = mapped_column(JSON, default=list)


class CreationKey(Base):
    __tablename__ = "creation_keys"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    interview_id: Mapped[str] = mapped_column(ForeignKey("interviews.id"), unique=True)
