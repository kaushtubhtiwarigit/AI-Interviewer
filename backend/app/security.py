import os
import time
from collections import defaultdict
from fastapi.responses import JSONResponse
from .auth import digest


def install_limits(app):
    local = defaultdict(lambda: [0, 0])

    @app.on_event("startup")
    async def connect_redis():
        if os.getenv("REDIS_URL"):
            from redis.asyncio import from_url

            app.state.rate_redis = from_url(os.environ["REDIS_URL"])

    @app.on_event("shutdown")
    async def close_redis():
        client = getattr(app.state, "rate_redis", None)
        if client:
            await client.aclose()
            app.state.rate_redis = None

    @app.middleware("http")
    async def limit_requests(request, call_next):
        redis_client = getattr(app.state, "rate_redis", None)
        try:
            content_length = int(request.headers.get("content-length", "0"))
        except ValueError:
            return JSONResponse({"detail": "Invalid content length"}, status_code=400)
        if content_length < 0:
            return JSONResponse({"detail": "Invalid content length"}, status_code=400)
        if content_length > 6 * 1024 * 1024:
            return JSONResponse({"detail": "Request is too large"}, status_code=413)
        key = digest(
            (request.client.host if request.client else "unknown")
            + request.cookies.get("elevatebox_session", "")
        )
        minute = int(time.time() / 60)
        if redis_client:
            bucket = f"elevatebox:requests:{key}:{minute}"
            try:
                hits = await redis_client.incr(bucket)
                if hits == 1:
                    await redis_client.expire(bucket, 65)
            except Exception:
                return JSONResponse(
                    {"detail": "Service temporarily unavailable"}, status_code=503
                )
        else:
            bucket = local[key]
            if bucket[0] != minute:
                bucket[:] = [minute, 0]
            bucket[1] += 1
            hits = bucket[1]
            if len(local) > 10000:
                for old in list(local):
                    if local[old][0] < minute - 1:
                        del local[old]
        if hits > 120:
            return JSONResponse(
                {"detail": "Too many requests. Please try again shortly."},
                status_code=429,
            )
        return await call_next(request)
