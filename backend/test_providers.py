import asyncio
import base64
import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from app.providers import (
    ProviderConfigurationError,
    ProviderRequestError,
    generate_response,
    speech_key,
    synthesize,
    transcribe,
)


class FakeSocket:
    def __init__(self, messages):
        self.messages = list(messages)
        self.sent = []

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def send(self, message):
        self.sent.append(message)

    def __aiter__(self):
        return self

    async def __anext__(self):
        if not self.messages:
            raise StopAsyncIteration
        return json.dumps(self.messages.pop(0))

    async def recv(self):
        await asyncio.sleep(0)
        if self.messages:
            return json.dumps(self.messages.pop(0))
        await asyncio.sleep(60)


class SpeechAdapterTest(unittest.TestCase):
    def test_json_mode_meets_input_requirement_and_rejects_incomplete_stream(self):
        async def events(kind):
            if kind == "success":
                yield SimpleNamespace(
                    type="response.output_text.delta", delta='{"ok":true}'
                )
            else:
                yield SimpleNamespace(type="response.incomplete")

        client = MagicMock()
        client.__aenter__ = AsyncMock(return_value=client)
        client.__aexit__ = AsyncMock(return_value=False)
        client.responses.create = AsyncMock(return_value=events("success"))
        with patch.dict(os.environ, {"OPENAI_API_KEY": "fixture"}), patch(
            "openai.AsyncOpenAI", return_value=client
        ):
            self.assertEqual(
                json.loads(
                    asyncio.run(generate_response("Return JSON", "{}", json_mode=True))
                ),
                {"ok": True},
            )
            request = client.responses.create.call_args.kwargs
            self.assertIn("json", request["input"].lower())
            self.assertEqual(request["text"]["format"]["type"], "json_object")
            self.assertFalse(request["store"])
            client.responses.create.return_value = events("incomplete")
            with self.assertRaises(ProviderRequestError):
                asyncio.run(generate_response("Return JSON", "{}", json_mode=True))

    def test_service_keys_precede_shared_key_and_never_cross_services(self):
        with patch.dict(os.environ, {"GNANI_API_KEY": " shared "}, clear=True):
            self.assertEqual(speech_key("STT"), "shared")
            self.assertEqual(speech_key("TTS"), "shared")
            os.environ["GNANI_STT_API_KEY"] = "stt-only"
            self.assertEqual(speech_key("STT"), "stt-only")
            self.assertEqual(speech_key("TTS"), "shared")
            del os.environ["GNANI_API_KEY"]
            with self.assertRaises(ProviderConfigurationError):
                speech_key("TTS")

    def test_tts_streams_pcm_and_uses_server_side_auth(self):
        pcm = bytes([0, 0, 1, 0])
        socket = FakeSocket(
            [
                {"type": "audio", "data": {"audio": base64.b64encode(pcm).decode()}},
                {"type": "complete"},
            ]
        )

        async def collect():
            return [chunk async for chunk in synthesize("Interview question")]

        with patch.dict(
            os.environ,
            {"GNANI_API_KEY": "shared-fixture", "GNANI_TTS_API_KEY": "tts-fixture"},
            clear=True,
        ), patch("websockets.asyncio.client.connect", return_value=socket) as connect:
            self.assertEqual(asyncio.run(collect()), [pcm])
        self.assertEqual(
            connect.call_args.kwargs["additional_headers"]["X-API-Key-ID"],
            "tts-fixture",
        )
        request = json.loads(socket.sent[0])
        self.assertEqual(request["audio_config"]["container"], "raw")
        self.assertEqual(request["audio_config"]["sample_rate"], 16000)

    def test_stt_relays_frames_and_final_transcript(self):
        socket = FakeSocket(
            [
                {"type": "connected"},
                {"type": "transcript", "text": "I used transactions", "is_final": True},
            ]
        )

        async def frames():
            yield bytes(1024)

        async def collect():
            stream = transcribe(frames())
            try:
                async for event in stream:
                    if event["type"] == "transcript":
                        return event["text"]
            finally:
                await stream.aclose()

        with patch.dict(
            os.environ,
            {"GNANI_API_KEY": "shared-fixture", "GNANI_STT_API_KEY": "stt-fixture"},
            clear=True,
        ), patch("websockets.asyncio.client.connect", return_value=socket) as connect:
            self.assertEqual(asyncio.run(collect()), "I used transactions")
        self.assertEqual(
            connect.call_args.kwargs["additional_headers"]["x-api-key-id"],
            "stt-fixture",
        )
        self.assertIn(bytes(1024), socket.sent)
        self.assertIn(json.dumps({"type": "commit"}), socket.sent)
