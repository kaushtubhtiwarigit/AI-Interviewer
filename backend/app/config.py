"""Deployment validation shared by the API and migration runner."""

import os
from urllib.parse import urlsplit

from sqlalchemy.engine import make_url


def database_url(*, for_migrations=False):
    value = (
        os.getenv("DATABASE_URL_UNPOOLED") if for_migrations else None
    ) or os.getenv("DATABASE_URL", "sqlite:///./elevatebox-dev.db")
    if value.startswith("postgres://"):
        value = "postgresql://" + value[len("postgres://") :]
    url = make_url(value)
    if url.drivername == "postgresql":
        url = url.set(drivername="postgresql+psycopg")
    return url


def validate_configuration():
    if int(os.getenv("MAX_ACTIVE_INTERVIEWS", "10")) < 1:
        raise RuntimeError("MAX_ACTIVE_INTERVIEWS must be positive")
    if (
        int(os.getenv("DB_POOL_SIZE", "5")) < 1
        or int(os.getenv("DB_MAX_OVERFLOW", "2")) < 0
    ):
        raise RuntimeError("Database pool limits must be bounded positive values")
    if os.getenv("ELEVATEBOX_MODE", "development") == "development":
        return
    if database_url().get_backend_name() != "postgresql":
        raise RuntimeError("Production requires PostgreSQL")
    if os.getenv("DEV_PROVIDERS", "0") != "0":
        raise RuntimeError("Production requires DEV_PROVIDERS=0")
    for name in ("FRONTEND_URL", "BACKEND_URL"):
        value = os.getenv(name, "").rstrip("/")
        parsed = urlsplit(value)
        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.path
            or parsed.query
            or parsed.fragment
        ):
            raise RuntimeError(f"{name} must be an HTTPS origin without a path")
        os.environ[name] = value
    if os.getenv("GOOGLE_REDIRECT_URI") != os.environ["BACKEND_URL"] + "/auth/callback":
        raise RuntimeError(
            "GOOGLE_REDIRECT_URI must equal BACKEND_URL + /auth/callback"
        )
