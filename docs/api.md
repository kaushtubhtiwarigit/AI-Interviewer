# API contracts

Interactive HTTP documentation is served at `/docs`, with machine-readable OpenAPI at `/openapi.json`.

| Method and path | Contract |
| --- | --- |
| GET /auth/config | Public environment and retention settings. |
| POST /auth/development | Test account sign-in, enabled only in development. |
| GET /auth/google?role=... | Google OAuth redirect for candidate or recruiter. |
| GET /auth/callback | State- and nonce-checked Google callback. |
| GET /auth/me | Current authenticated identity. |
| POST /auth/logout | Revoke the HTTP-only session cookie. |
| POST /blueprints | Recruiter-only valid plan with bounded role-specific refinement; retains the JSON sections contract. |
| POST /blueprints/stream | Recruiter-only SSE: immediate template, partial section refinements, ready or editable fallback. |
| GET /recruiter/interviews/{id} | Recruiter-owned interview details and invitation/report status. |
| POST /documents/pdf | Recruiter-only PDF text extraction. |
| POST /interviews | Validate totals and create assignment plus invitation atomically. Accepts an Idempotency-Key header. |
| GET /interviews | Return only assignments accessible to the current candidate or recruiter organisation. |
| GET /interviews/{id} | Candidate preparation metadata, or id and status for a completed assignment so the browser can return to the dashboard. |
| POST /interviews/{id}/resume | Validate and extract resume PDF. Maximum 5 MB and 50 pages. |
| GET /interviews/{id}/repositories?url=... | List public GitHub repositories. |
| PUT /interviews/{id}/projects | Validate project selection and save bounded source context. |
| POST /interviews/{id}/consent | Require explicit agreement and a prepared profile. Save consent version and timestamp idempotently. |
| POST /invitations/redeem | Require the invitation's verified email and an unexpired assignment. |
| GET /interviews/{id}/invitation | Recruiter-only delivery status. |
| GET /reports/{id} | Recruiter-only processing state or evidence-based report. |
| POST /reports/{id}/retry | Requeue a failed evaluation. |
| POST /reports/{id}/decision | Record the human decision and verification identity. |
| GET /health | Process liveness. |
| GET /ready | PostgreSQL/optional Redis readiness and audio_recording: false. |
| GET /internal/metrics | Require the configured bearer metrics token. |

## Voice WebSocket

`/interviews/{id}/voice` authenticates with the same HTTP-only cookie and validates origin, ownership, deadline and consent. A database lease permits one active owner. The interview timer advances during the active connection and pauses for detected speech-provider outages. The absolute deadline still applies.

Each browser binary packet contains a four-byte unsigned little-endian sequence number followed by exactly 1,024 bytes of mono 16 kHz PCM16. The server puts audio into a bounded memory queue and returns `{"type":"ack","sequence":N}` as a transport receipt. It performs no database transaction per audio frame and saves no audio. Duplicate sequences within the same connection return the current receipt. Gaps return the last accepted sequence.

The restored event includes `ack: -1`, `audio_sequence_reset: true`, `audio_retained: false`, the current question, turn and saved text state. Every new socket starts at sequence zero. The browser clears pending microphone packets rather than replaying them across connections. Confirmed answers survive reconnection; unconfirmed speech may need repetition.

Server events include `restored`, `thinking`, `question`, `reminder`, `closing`, `audio`, `audio_complete`, `interrupted`, `timer`, `error` and `completed`. Each spoken message and its audio carry a unique `speech_id`, including repeated questions and reminders within the same answer turn. AI audio contains base64 raw mono PCM16 at 16 kHz. The browser schedules playback using one resumed Web Audio context and rejects audio for other speech identifiers. Audio is transient in both directions.

The browser sends `greeting_finished` only after the full prepared introduction plays, then sends `playback_finished` with the matching `speech_id` after each spoken message. Microphone input is suppressed during AI speech and its short echo tail. The server accepts confirmed answers only after playback, and ignores stale playback acknowledgements. A reconnect during question playback replays the saved question with a new speech identifier.

`question_number` counts newly asked questions, including follow-ups, and survives reconnects. Repeats, reminders, the greeting and closing do not increase it. `section_number` and `total_sections` describe the separate outline; no fixed total question count is advertised because questioning adapts to the available time. Section budgets include AI speaking time. Reaching a follow-up cap starts a fresh question within the topic while time remains. A short closing reserve keeps natural completion near the configured duration. Both natural completion and manual End return the candidate to `/candidate/dashboard`.

Client text events include `interrupt`, `device_pause` and `end`. Development providers additionally accept `dev_answer` from browser speech recognition; this event is disabled for live providers. Candidate transcripts are not emitted to the interview room.

Confirmed answers and turn checkpoints commit atomically. Periodic checkpoints run about every two seconds and renew a 15-second ownership lease. Disconnect cleanup releases ownership and admission even when the connection handler is cancelled. After process failure, reconnects wait for lease expiry. No stored raw audio or audio replay is available after restart.

`MAX_ACTIVE_INTERVIEWS` defaults to 3, with one API process/replica. Close code 4429 means all slots are busy; clients retry after ten seconds. Code 4409 with reason `Interview already active` waits for session recovery. Other 4400-range codes reject workflow/authentication. Code 4503 indicates provider configuration/service unavailability and triggers a delayed retry.

Consent version 3 saves `recording: false`, `transcription: true` and explicit AI acknowledgement. Recording endpoints `/reports/{id}/audio`, `/reports/{id}/audio-url` and `/media/{id}` are removed and return 404. Report evidence uses `elapsed_seconds` for interview-relative text timestamps. Existing stored report evidence is normalised from its legacy timestamp field when read.

## Evaluation

Each blueprint fixes section weights and optional concept rubrics before the interview. The evidence extractor returns concept classifications, transcript references and exact excerpts. The backend rejects evidence whose excerpt does not occur in the referenced answer, then calculates marks using fixed full- and partial-credit rules.

Unassessed concepts retain insufficient evidence. The report shows earned marks, assessed marks, coverage and a score on assessed criteria. An assessment with no evidence has no numeric score. Recommendations remain advisory. Only the explicit recruiter decision endpoint changes the final human decision.

The current advisory cutoff for a fully assessed rubric is 70 percent. Incomplete coverage requires manual review. This default needs hiring-team calibration with real interviews before production use.
