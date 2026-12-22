"""Small live-account checks using synthetic speech and no candidate data."""

import asyncio
import json
import time
import wave
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
load_dotenv()

from app.agent import interview_question
from app.providers import generate_response, synthesize, transcribe


def failure(exc):
    response = getattr(exc, "response", None)
    return {
        "status": "failed",
        "error_type": type(exc).__name__,
        "http_status": getattr(exc, "status_code", None)
        or getattr(response, "status_code", None),
    }


async def reasoning():
    results = {}
    for name, operation in (
        (
            "openai_responses",
            lambda: generate_response(
                "Respond with exactly: Integration check passed.", "Check connection."
            ),
        ),
        (
            "openai_adk",
            lambda: interview_question(
                "You are an AI interviewer. Ask one short introductory question. Output only the question.",
                "Role: operations specialist. Interview section: introduction.",
            ),
        ),
    ):
        started = time.perf_counter()
        try:
            response = await asyncio.wait_for(operation(), timeout=60)
            if not response.strip():
                raise RuntimeError("Empty model output")
            results[name] = {
                "status": "passed",
                "seconds": round(time.perf_counter() - started, 3),
                "response": response,
            }
        except Exception as exc:
            results[name] = failure(exc)
    return results


async def speech():
    results = {}
    started = time.perf_counter()
    try:
        chunks = []
        async with asyncio.timeout(45):
            async for chunk in synthesize(
                "Hello. This is an elevateBox speech integration test. I used a database transaction to prevent duplicate orders."
            ):
                chunks.append(chunk)
        pcm = b"".join(chunks)
        if not pcm or len(pcm) % 2:
            raise RuntimeError("Missing or malformed PCM audio")
        output = ROOT / "output" / "provider-check.wav"
        output.parent.mkdir(exist_ok=True)
        with wave.open(str(output), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(16000)
            wav.writeframes(pcm)
        results["gnani_tts"] = {
            "status": "passed",
            "seconds": round(time.perf_counter() - started, 3),
            "audio_seconds": round(len(pcm) / 32000, 3),
            "chunks": len(chunks),
        }
    except Exception as exc:
        results["gnani_tts"] = failure(exc)
        results["gnani_stt"] = {
            "status": "not_tested",
            "reason": "TTS sample unavailable",
        }
        return results

    async def frames():
        for index in range(0, len(pcm), 1024):
            yield pcm[index : index + 1024].ljust(1024, b"\0")
            await asyncio.sleep(0.032)
        for _ in range(40):
            yield bytes(1024)
            await asyncio.sleep(0.032)

    started = time.perf_counter()
    try:
        transcripts = []
        async with asyncio.timeout(45):
            async for event in transcribe(frames()):
                if event["type"] == "transcript" and event.get("is_final"):
                    transcripts.append(event["text"])
        if not transcripts:
            raise RuntimeError("No final transcript returned")
        results["gnani_stt"] = {
            "status": "passed",
            "seconds": round(time.perf_counter() - started, 3),
            "transcript": " ".join(transcripts),
        }
    except Exception as exc:
        results["gnani_stt"] = failure(exc)
    return results


async def main():
    model_results = await reasoning()
    speech_results = await speech()
    result = {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "input": "synthetic speech and small model prompts; no candidate data",
        "checks": {**model_results, **speech_results},
    }
    output = ROOT / "output" / "provider-check.json"
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result))
    if any(check["status"] != "passed" for check in result["checks"].values()):
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
