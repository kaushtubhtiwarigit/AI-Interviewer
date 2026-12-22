"""Server-side integrations for interview reasoning and speech."""

import asyncio
import base64
import json
import importlib
import os
import time
from collections.abc import AsyncIterator
from typing import Literal
from .metrics import observe, record_usage


class ProviderConfigurationError(RuntimeError):
    pass


class ProviderRequestError(RuntimeError):
    pass


def required_setting(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise ProviderConfigurationError(f"{name} is required")
    return value


def speech_key(service: Literal["STT", "TTS"]) -> str:
    name = f"GNANI_{service}_API_KEY"
    value = os.getenv(name, "").strip() or os.getenv("GNANI_API_KEY", "").strip()
    if not value:
        raise ProviderConfigurationError(f"{name} or GNANI_API_KEY is required")
    return value


async def generate_response(
    instructions: str, content: str, *, json_mode: bool = False,
    model: str | None = None, max_output_tokens: int | None = None,
    temperature: float | None = None, timeout: float = 30, max_retries: int = 2,
    on_delta=None,
) -> str:
    """Call OpenAI Responses without placing provider credentials in the browser."""
    # Keep first-request SDK imports off the event loop, so the editable
    # blueprint can stream immediately even on a fresh API process.
    sdk = await asyncio.to_thread(importlib.import_module, "openai")
    APIError, AsyncOpenAI = sdk.APIError, sdk.AsyncOpenAI

    started = time.perf_counter()
    text = []
    try:
        async with AsyncOpenAI(
            api_key=required_setting("OPENAI_API_KEY"), timeout=timeout, max_retries=max_retries
        ) as client:
            stream = await client.responses.create(
                model=model or os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
                instructions=instructions,
                # JSON mode validates the input messages independently of the
                # top-level instructions. Include the format explicitly here.
                input=(
                    ("Return a JSON object for this input:\n" + content)
                    if json_mode
                    else content
                ),
                stream=True,
                store=False,
                **({"max_output_tokens": max_output_tokens} if max_output_tokens is not None else {}),
                **({"temperature": temperature} if temperature is not None else {}),
                **({"text": {"format": {"type": "json_object"}}} if json_mode else {}),
            )
            async for event in stream:
                if event.type == "response.output_text.delta":
                    if not text:
                        observe("llm_first_token", time.perf_counter() - started)
                    text.append(event.delta)
                    if on_delta:
                        on_delta(event.delta)
                elif event.type == "response.completed" and event.response.usage:
                    record_usage(
                        event.response.usage.input_tokens,
                        event.response.usage.output_tokens,
                    )
                elif event.type in ("response.failed", "response.incomplete", "error"):
                    raise ProviderRequestError(
                        "The reasoning provider did not complete the response. Try again."
                    )
    except APIError:
        raise ProviderRequestError(
            "The reasoning provider request failed. Check provider access and quotas, then try again."
        ) from None
    if not text:
        raise ProviderRequestError(
            "The reasoning provider returned an empty response. Try again."
        )
    return "".join(text)


async def synthesize(text: str) -> AsyncIterator[bytes]:
    """Yield mono PCM16 chunks from Gnani's realtime API."""
    from websockets.asyncio.client import connect

    key = speech_key("TTS")
    started = time.perf_counter()
    first = True
    request = {
        "text": text,
        "voice": os.getenv("GNANI_TTS_VOICE", "Shivani"),
        "model": "timbre-v3.0",
        "language": os.getenv("GNANI_LANGUAGE", "en-IN"),
        "audio_config": {
            "sample_rate": 16000,
            "container": "raw",
            "encoding": "pcm_s16le",
        },
    }
    async with connect(
        "wss://api.vachana.ai/api/v1/tts",
        additional_headers={"X-API-Key-ID": key},
        open_timeout=10,
    ) as ws:
        await ws.send(json.dumps(request))
        async for raw in ws:
            message = json.loads(raw)
            if message["type"] == "audio":
                if first:
                    observe("tts_first_audio", time.perf_counter() - started)
                    first = False
                yield base64.b64decode(message["data"]["audio"], validate=True)
            elif message["type"] == "complete":
                return
            elif message["type"] == "error":
                raise RuntimeError("Gnani TTS failed")
        raise RuntimeError("Gnani TTS closed before completion")


async def transcribe(pcm_frames: AsyncIterator[bytes]) -> AsyncIterator[dict]:
    """Stream mono 16 kHz PCM16 frames and yield provider transcript events."""
    from websockets.asyncio.client import connect

    key = speech_key("STT")
    headers = {
        "x-api-key-id": key,
        "model": "prisma-v3.0",
        "language_code": os.getenv("GNANI_LANGUAGE", "en-IN"),
        "x-sample-rate": "16000",
        "x-idle-timeout-sec": "300",
    }
    async with connect(
        "wss://api.vachana.ai/stt/v3/stream",
        additional_headers=headers,
        open_timeout=10,
    ) as ws:

        async def send_frames():
            async for frame in pcm_frames:
                if len(frame) != 1024:
                    raise ValueError("Gnani STT requires 1024-byte PCM frames")
                await ws.send(frame)
            await ws.send(json.dumps({"type": "commit"}))

        sender = asyncio.create_task(send_frames())
        receiver = None
        try:
            while True:
                receiver = asyncio.create_task(ws.recv())
                if sender.done():
                    sender.result()
                    try:
                        raw = await asyncio.wait_for(receiver, timeout=5)
                    except TimeoutError:
                        return
                else:
                    done, _ = await asyncio.wait(
                        {sender, receiver}, return_when=asyncio.FIRST_COMPLETED
                    )
                    if sender in done:
                        sender.result()
                        try:
                            raw = await asyncio.wait_for(receiver, timeout=5)
                        except TimeoutError:
                            return
                    else:
                        raw = receiver.result()
                message = json.loads(raw)
                if message.get("type") == "transcript":
                    if message.get("latency") is not None:
                        observe("stt_processing", message["latency"] / 1000)
                    yield message
                elif message.get("type") in ("speech_start", "connected"):
                    yield message
                elif message.get("type") == "error":
                    raise RuntimeError("Gnani STT failed")
        finally:
            sender.cancel()
            if receiver:
                receiver.cancel()
            await asyncio.gather(
                sender, *([receiver] if receiver else []), return_exceptions=True
            )
