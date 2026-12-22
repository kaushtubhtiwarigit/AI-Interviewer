# Recruiter dashboard and interview wizard

The authenticated recruiter dashboard is at `/recruiter/dashboard`. It uses real account data. A separate labelled design preview at `/preview/recruiter` contains the twelve supplied sample candidates; sample interviews are never inserted into the database.

The dashboard has live search, interview detail dialogs, scorecard links, candidate/role directories, account sign-out and three mutually exclusive groups:

- Pending: unfinished, unexpired invitations.
- Awaiting review: finished interviews without a recruiter decision. While the scorecard is processing or has failed, the card remains visible with its report status; Review becomes available when the scorecard is ready.
- Completed: interviews with a recorded recruiter decision. The existing API decisions `proceed` and `do_not_proceed` are displayed as Shortlisted and Rejected. On hold is supported in the supplied design fixtures; the existing decision API was not expanded.

Expired invitations have a separate view within the Pending column. The dashboard refreshes every 15 seconds and on window focus/visibility changes. Column counts follow filtered data. Long lists scroll within each column. No Settings action was added.

`/recruiter/interviews/create` has three steps: Interview type, Role details, and Review and invite. It retains the existing experience/duration choices, technical-only GitHub request, PDF extraction, section/rubric data, deadline validation, invitation API and idempotency key. The blueprint supports editable names, minutes, marks, removal/addition, native drag reordering, and arrow-key reordering from a drag handle. Introduction and Closing names/zero marks remain locked. Auto-balance assigns positive whole minutes and exactly 100 marks. Candidate email and future deadline are required before Send is enabled. A confirmation displays the saved role, email and deadline, with Back to interviews and Create another.

## Fast blueprint generation

The browser displays a valid local plan immediately. Introduction and Closing receive one minute each; the middle allocation is approximately 60/40, except five-minute interviews use a single three-minute scored section. Rubric weights are computed locally/server-side. The model only refines section titles, focus and suggested question counts; no full questions or sequential rubric calls are made during generation. Existing live question generation happens later in the candidate voice workflow.

`POST /blueprints` retains its JSON sections response. The additive `POST /blueprints/stream` emits SSE events: template, status, section, ready, fallback and heartbeat. The server streams complete section objects as model output arrives. User edits, reordered sections and removals survive late refinement because UI rows retain stable identities.

The API uses one bounded model request with `OPENAI_BLUEPRINT_MODEL` (default `gpt-4.1-mini`), JSON mode, low temperature and a 350-token output cap. After 4.8 seconds it keeps the editable plan and retries once in the background. Cache keys include the workspace and all generation inputs; identical requests reuse completed results. The process-local cache is bounded to 128 plans, with a 30-minute TTL for AI results and a short fallback TTL. A shared cache would be needed for multiple API workers. Provider SDK imports run off the event loop. PDF extraction starts on file selection, is cached in the browser session and is independent of Generate. File changes/removal cancel stale extraction.

Stage metrics include `pdf_parse`, `blueprint_model`, `blueprint_total` and `llm_first_token`. No candidate data or credentials are logged by these timings.

## Verification, 20 December 2026

- All 41 backend tests passed, including blueprint budgets/rubric totals, streamed partial sections, bounded failure recovery, cache hits, workspace isolation and recruiter detail authorization. Existing interview voice/evaluation tests passed.
- TypeScript, ESLint and the production build passed.
- Browser checks covered the dashboard and all wizard steps at 1280×720, 1366×768, 1440×900 and 1920×1080. The page dimensions matched each viewport, the summary had no internal overflow and actions remained visible. Screenshots are under `output/playwright/recruiter-*`.
- `check-recruiter-redesign.js` passed search, detail dialogs, type selection, PDF size/type errors, upload-time parsing, immediate templates, preserving edits/removals/order during late AI responses, auto-balance, email/deadline validation, invitation submission, confirmation, candidate/role views, model failure fallback and reduced motion. It reported zero uncaught page errors. The intentional provider-failure test produces an expected HTTP 503 console entry.
- `check-recruiter-board-states.js` passed exclusive grouping, visibility of processing/failed reports, expiry handling, recruiter detail routing, scorecard links and internal scrolling for 45 cards without document overflow.
- A live synthetic generation check returned the editable template in 0.005 seconds, the first tailored section in 3.610 seconds and the completed AI refinement in 4.677 seconds. The identical cached JSON request took 0.007 seconds. This is one local observation, not a latency guarantee. The script sends no invitation. Raw results: `output/blueprint-speed-check.json`.

Browser invitation tests used mocked HTTP responses. Backend invitation validation/persistence ran against an isolated test database. Email delivery and external recipient inboxes were not exercised. Existing Google OAuth and all interview audio behavior remain unchanged by this redesign.
