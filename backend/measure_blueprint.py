"""Measure one synthetic blueprint request and its cache hit; send no invitation."""

import json
import time
from pathlib import Path

import httpx


def run():
    with httpx.Client(base_url="http://localhost:8000", timeout=20) as client:
        config = client.get("/auth/config").json()
        if not config["development"]:
            raise RuntimeError("This check requires local development sign-in")
        client.post("/auth/development", json={"role":"recruiter"}).raise_for_status()
        request = {"role":"Backend Developer — blueprint timing check", "description":"Build TypeScript order APIs backed by PostgreSQL. Assess transaction boundaries, retries, idempotency, automated tests and service monitoring.", "experience":"Mid-Level", "duration":15, "interview_type":"technical", "github_required":False}
        started = time.perf_counter()
        result = {"input":"synthetic role; no invitation sent", "live_providers":not config["development_providers"], "events":[]}
        final = None
        with client.stream("POST", "/blueprints/stream", json=request) as response:
            response.raise_for_status()
            for line in response.iter_lines():
                if not line.startswith("data: "):
                    continue
                event=json.loads(line[6:])
                if event["type"] == "heartbeat":
                    continue
                elapsed=round(time.perf_counter()-started,3)
                result["events"].append({"type":event["type"],"seconds":elapsed,"source":event.get("source")})
                if event["type"] == "template":
                    result["editable_template_seconds"]=elapsed
                if event["type"] == "section" and "first_tailored_section_seconds" not in result:
                    result["first_tailored_section_seconds"]=elapsed
                if event["type"] in ("ready","fallback"):
                    final=event
                    result["ready_seconds"]=elapsed
        result["source"]=final["source"]
        result["section_names"]=[section["name"] for section in final["sections"]]
        started=time.perf_counter()
        cached=client.post("/blueprints",json=request)
        cached.raise_for_status()
        result["cached_seconds"]=round(time.perf_counter()-started,3)
        result["cache_hit"]=cached.json().get("cached",False)
        path=Path(__file__).resolve().parents[1]/"output"/"blueprint-speed-check.json"
        path.write_text(json.dumps(result,indent=2),encoding="utf-8")
        print(json.dumps(result,indent=2))


if __name__ == "__main__":
    run()
