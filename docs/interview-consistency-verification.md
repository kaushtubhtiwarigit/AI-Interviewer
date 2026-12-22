# Interview consistency verification

Verified locally on 20 December 2026 with the frontend at http://localhost:3101 and API at http://localhost:8000.

- All 35 backend unit/integration tests passed, including actual-question counting, repeat/reconnect continuity, rejection of stale playback acknowledgements, microphone echo gating, and completed-assignment metadata.
- Pacing simulations for 5-, 15-, and 30-minute interviews confirmed that more time produces more questions and that exhausting follow-ups does not close the interview early. A specific regression covers a 15-minute interview at the five-minute mark.
- Frontend lint, TypeScript checking, and production build passed.
- `output/playwright/check-interview-consistency.js` passed in Chrome with synthetic devices, mocked HTTP/WebSocket events, and real Web Audio PCM playback. It confirmed one resumed audio context, uninterrupted four-second opening playback, muted microphone frames during the opening, ignored stale audio, stable counts for repeats, an increment for a new question, and restoration of the actual question after a reminder. It reported zero uncaught page errors.
- Browser checks confirmed dashboard navigation after natural completion, manual End, the legacy completion URL, and reopening a completed interview.
- Both local services were restarted with their existing configuration; the API health endpoint returned `status: ok`.

These checks validate application timing and message association using synthetic audio. They do not establish live provider speech quality, exact word-level caption timing, or a full human 15-minute conversation. Overall timing depends on candidate answer length, provider availability, and network latency; the flow reserves a short closing period and allows a final answer to finish.
