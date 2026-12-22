import hashlib
import json
import logging
import os
import secrets
import time
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError

from .models import LoginSession, OAuthAttempt, Organisation

logger = logging.getLogger(__name__)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def install_auth(app, sessions):
    development = os.getenv("ELEVATEBOX_MODE", "development") == "development"
    frontend = os.getenv("FRONTEND_URL", "http://localhost:3000")
    callback = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:8000/auth/callback")
    memberships = json.loads(os.getenv("RECRUITER_MEMBERSHIPS") or "{}")
    organisations = json.loads(os.getenv("ORGANISATIONS") or "{}")

    def get_login(request):
        token = request.cookies.get("elevatebox_session", "")
        with sessions() as db:
            login = db.get(LoginSession, digest(token))
            if not login or login.expires < time.time():
                raise HTTPException(401, "Please sign in")
            return login

    def identity(request: Request):
        if (
            development
            and os.getenv("ALLOW_TEST_HEADERS") == "1"
            and request.headers.get("x-dev-user")
        ):
            return request.headers["x-dev-user"].lower(), request.headers.get(
                "x-dev-role", "candidate"
            )
        login = get_login(request)
        if request.scope.get("method", "GET") not in ("GET", "HEAD", "OPTIONS"):
            origin = request.headers.get("origin")
            if origin and origin != frontend:
                raise HTTPException(403, "Invalid request origin")
        return (
            login.organisation if login.role == "recruiter" else login.email
        ), login.role

    def issue(response, email, role, name, subject=None):
        name = name.strip()[:200] if isinstance(name, str) else ""
        organisation = None
        organisation_name = os.getenv("COMPANY_NAME", "elevateBox hiring team")
        if role == "recruiter":
            organisation = memberships.get(email)
            if development and email == os.getenv(
                "DEV_RECRUITER_EMAIL", "recruiter@example.com"
            ):
                organisation = "development-company"
            if not organisation:
                if not subject:
                    raise HTTPException(400, "A verified Google identity is required")
                # Each Google identity gets a stable private workspace. Shared
                # domains never grant access to another recruiter's records.
                organisation = "google:" + digest(subject)
                organisation_name = f"{name or email}'s hiring team"[:200]
        token = secrets.token_urlsafe(32)
        with sessions() as db:
            if organisation and not db.get(Organisation, organisation):
                try:
                    with db.begin_nested():
                        db.add(
                            Organisation(
                                id=organisation,
                                name=organisations.get(organisation, organisation_name),
                            )
                        )
                        db.flush()
                except IntegrityError:
                    # Concurrent first logins may have created the same workspace.
                    if not db.get(Organisation, organisation):
                        raise
            db.add(
                LoginSession(
                    token_hash=digest(token),
                    email=email,
                    role=role,
                    name=name,
                    organisation=organisation,
                    expires=time.time() + 604800,
                )
            )
            db.commit()
        response.set_cookie(
            "elevatebox_session",
            token,
            httponly=True,
            secure=not development,
            samesite="lax",
            max_age=604800,
            path="/",
        )
        return response

    @app.get("/auth/config")
    def config():
        return {
            "development": development,
            "development_providers": development and os.getenv("DEV_PROVIDERS") == "1",
            "company": os.getenv("COMPANY_NAME", "elevateBox hiring team"),
            "retention_days": int(os.getenv("RETENTION_DAYS", "30")),
            "audio_recording": False,
            "google_sign_in_available": bool(
                os.getenv("GOOGLE_CLIENT_ID") and os.getenv("GOOGLE_CLIENT_SECRET")
            ),
        }

    class DevLogin(BaseModel):
        role: str

    @app.post("/auth/development")
    def dev_login(data: DevLogin):
        if not development or data.role not in ("candidate", "recruiter"):
            raise HTTPException(404, "Not found")
        email = (
            os.getenv("DEV_RECRUITER_EMAIL", "recruiter@example.com")
            if data.role == "recruiter"
            else os.getenv("DEV_CANDIDATE_EMAIL", "candidate@example.com")
        )
        response = Response(content='{"signed_in":true}', media_type="application/json")
        return issue(response, email, data.role, "Development " + data.role)

    @app.get("/auth/google")
    async def google(role: str):
        if role not in ("candidate", "recruiter"):
            raise HTTPException(422, "Invalid role")
        if not os.getenv("GOOGLE_CLIENT_ID") or not os.getenv("GOOGLE_CLIENT_SECRET"):
            raise HTTPException(503, "Google OAuth credentials are missing")
        state, nonce = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        with sessions() as db:
            db.add(
                OAuthAttempt(
                    state=state, nonce=nonce, role=role, expires=time.time() + 600
                )
            )
            db.commit()
        url = "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(
            {
                "client_id": os.environ["GOOGLE_CLIENT_ID"],
                "redirect_uri": callback,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "nonce": nonce,
            }
        )
        response = RedirectResponse(url)
        response.set_cookie(
            "oauth_state",
            state,
            httponly=True,
            secure=not development,
            samesite="lax",
            max_age=600,
        )
        return response

    @app.get("/auth/callback")
    async def google_callback(request: Request, code: str, state: str):
        if not secrets.compare_digest(request.cookies.get("oauth_state", ""), state):
            raise HTTPException(400, "Invalid sign-in state")
        with sessions() as db:
            attempt = db.get(OAuthAttempt, state)
            if not attempt or attempt.expires < time.time():
                raise HTTPException(400, "Sign-in expired")
            role, nonce = attempt.role, attempt.nonce
            db.delete(attempt)
            db.commit()
        async with httpx.AsyncClient(timeout=15) as client:
            result = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": os.environ["GOOGLE_CLIENT_ID"],
                    "client_secret": os.environ["GOOGLE_CLIENT_SECRET"],
                    "redirect_uri": callback,
                    "grant_type": "authorization_code",
                },
            )
        if result.status_code != 200:
            raise HTTPException(400, "Google sign-in failed")
        from google.oauth2 import id_token
        from google.auth.transport.requests import Request as GoogleRequest
        import asyncio

        try:
            claims = await asyncio.to_thread(
                id_token.verify_oauth2_token,
                result.json()["id_token"],
                GoogleRequest(),
                os.environ["GOOGLE_CLIENT_ID"],
                clock_skew_in_seconds=60,
            )
        except Exception as exc:
            reason = "other"
            detail = str(exc).lower()
            if "too early" in detail:
                reason = "issued_in_future"
            elif "expired" in detail:
                reason = "expired"
            elif "audience" in detail:
                reason = "audience"
            elif "issuer" in detail:
                reason = "issuer"
            logger.warning("google_identity_token_verification_failed error_type=%s reason=%s", type(exc).__name__, reason)
            raise HTTPException(400, "Google identity validation failed") from exc
        if claims.get("nonce") != nonce:
            logger.warning("google_identity_claim_rejected reason=nonce_mismatch nonce_present=%s", "nonce" in claims)
            raise HTTPException(400, "Google identity validation failed")
        if claims.get("email_verified") is not True:
            logger.warning("google_identity_claim_rejected reason=email_unverified")
            raise HTTPException(400, "Google identity validation failed")
        if not isinstance(claims.get("email"), str) or not claims["email"].strip():
            logger.warning("google_identity_claim_rejected reason=email_missing")
            raise HTTPException(400, "Google identity validation failed")
        if not isinstance(claims.get("sub"), str) or not claims["sub"].strip():
            logger.warning("google_identity_claim_rejected reason=subject_missing")
            raise HTTPException(400, "Google identity validation failed")
        response = RedirectResponse(frontend + f"/{role}/dashboard")
        response.delete_cookie("oauth_state")
        return issue(
            response,
            claims["email"].strip().lower(),
            role,
            claims.get("name", ""),
            subject=claims["sub"],
        )

    @app.get("/auth/me")
    def me(request: Request):
        login = get_login(request)
        return {
            "email": login.email,
            "name": login.name,
            "role": login.role,
            "development": development,
            "development_providers": development and os.getenv("DEV_PROVIDERS") == "1",
        }

    @app.post("/auth/logout")
    def logout(request: Request):
        identity(request)
        with sessions() as db:
            login = db.get(
                LoginSession, digest(request.cookies.get("elevatebox_session", ""))
            )
            if login:
                db.delete(login)
                db.commit()
        response = Response(
            content='{"signed_out":true}', media_type="application/json"
        )
        response.delete_cookie("elevatebox_session")
        return response

    return identity, get_login
