"""Measure a small HTTP baseline against the running development API."""

import json
import os
import statistics
import time
import math
from datetime import datetime, timezone
from pathlib import Path

import httpx

base = os.getenv("SMOKE_API_URL", "http://localhost:8000")
with httpx.Client(base_url=base, timeout=20) as client:
    if not client.get("/auth/config").json().get("development_providers"):
        raise RuntimeError("Run this baseline only with development providers")
    client.post("/auth/development", json={"role": "recruiter"}).raise_for_status()
    samples = []
    for _ in range(30):
        started = time.perf_counter()
        response=client.get("/interviews")
        response.raise_for_status()
        samples.append((time.perf_counter() - started) * 1000)
    ordered = sorted(samples)
    result = {
        "endpoint": "authenticated GET /interviews",
        "requests": 30,
        "concurrency": 1,
        "records":len(response.json()),
        "recorded_at":datetime.now(timezone.utc).isoformat(),
        "tail_percentile_method":"nearest_rank",
        "p50_ms": round(statistics.median(ordered), 3),
        "p95_ms": round(ordered[math.ceil(len(ordered)*.95)-1], 3),
        "p99_ms": round(ordered[math.ceil(len(ordered)*.99)-1], 3),
        "environment": os.getenv(
            "BENCHMARK_ENVIRONMENT", "unspecified development environment"
        ),
        "voice_latency_measured": False,
    }
    destination = (
        Path(__file__).resolve().parent.parent / "output" / "http-baseline.json"
    )
    destination.parent.mkdir(exist_ok=True)
    destination.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result))
