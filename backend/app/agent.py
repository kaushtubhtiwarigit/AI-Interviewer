"""ADK orchestration backed by the configured OpenAI model."""

import os
import asyncio
import secrets
import time
from functools import lru_cache
from .metrics import observe, record_usage


@lru_cache(maxsize=1)
def _adk_types():
    from google.adk.agents import LlmAgent
    from google.adk.models.lite_llm import LiteLlm
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types
    from google.adk.agents.run_config import RunConfig, StreamingMode

    return (
        LlmAgent,
        LiteLlm,
        Runner,
        InMemorySessionService,
        types,
        RunConfig,
        StreamingMode,
    )


async def interview_question(instructions: str, context: str) -> str:
    # Importing the framework and constructing LiteLLM can be slow on a cold
    # worker. Keep audio ingestion, leases and timer heartbeats responsive.
    (
        LlmAgent,
        LiteLlm,
        Runner,
        InMemorySessionService,
        types,
        RunConfig,
        StreamingMode,
    ) = await asyncio.to_thread(_adk_types)
    model = await asyncio.to_thread(
        LiteLlm,
        model="openai/" + os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
        store=False,
    )

    sessions = InMemorySessionService()
    session_id = secrets.token_hex(16)
    await sessions.create_session(
        app_name="elevatebox", user_id="interviewer", session_id=session_id
    )
    agent = LlmAgent(
        name="interviewer",
        model=model,
        instruction=instructions,
    )
    runner = Runner(agent=agent, app_name="elevatebox", session_service=sessions)
    message = types.Content(role="user", parts=[types.Part(text=context)])
    started = time.perf_counter()
    first = True
    async for event in runner.run_async(
        user_id="interviewer",
        session_id=session_id,
        new_message=message,
        run_config=RunConfig(streaming_mode=StreamingMode.SSE),
    ):
        if event.content and any(part.text for part in event.content.parts) and first:
            observe("llm_first_token", time.perf_counter() - started)
            first = False
        if event.is_final_response() and event.content:
            if event.usage_metadata:
                record_usage(
                    event.usage_metadata.prompt_token_count or 0,
                    event.usage_metadata.candidates_token_count or 0,
                )
            text = "".join(part.text or "" for part in event.content.parts)
            if text.strip():
                return text
    raise RuntimeError("Interview agent returned no question")
