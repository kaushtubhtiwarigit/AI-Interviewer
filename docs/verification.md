# Verification record

## 20 December 2026: Public deployment

The Hostinger Node.js frontend deployment completed at https://aiinterview.brogotyou.com. Public HTTPS checks for the landing page, authentication page and both dashboards returned HTTP 200; the published auth JavaScript contains `https://api.aiinterview.brogotyou.com`. Local production builds passed before and after the worker-thread configuration required by Hostinger's Turbopack sandbox.

AWS CloudFormation stack `elevatebox-backend` completed in `ap-south-2`, provisioning EC2 `i-088c484b013c4e838` and Elastic IP `16.112.107.168`. Cloud-init, Docker Compose, API DNS and the public backend readiness check passed. Backend image `fe5731fe6c5f` built successfully. The failed initial stack was deleted. Google sign-in now reaches Google's account sign-in page using the exact production callback with no `redirect_uri_mismatch`; an authenticated browser sign-in has not yet been exercised. See [deployment status](live-deployment.md).

## 20 December 2026: Neon setup and production activation

`npm i -g neon@latest` installed Neon CLI 9.22.2; after the user completed the CLI browser sign-in, `neon init -y --org-id org-broad-lab-64765620 --project-id purple-moon-26834539 --branch production --services postgres` linked the named production branch. `neon deploy` completed successfully, and `neon config plan` reported `No changes — branch production already matches the policy.` No Neon Auth, Functions or other optional services were provisioned.

The existing `.env` retained its original application/provider values and received `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, and Neon branch metadata. SQLAlchemy + psycopg 3 uses the pooled URL for the persistent FastAPI process; Alembic uses Neon's direct URL. The production migration completed at `8b94e012ac31`.

`npm run build` from the repository root passed. `npm start` started Next.js 16.5.3; a local `/auth` request returned HTTP 200. The complete 45-test backend suite passed. On a one-day disposable Neon branch, the real HTTP/WebSocket invitation-to-decision flow passed. Postgres read-back confirmed one interview and one saved decision and no `audio_segments` table. The branch was deleted after testing.

The public API returned `/ready` HTTP 200 with `audio_recording: false`; `/auth/config` reported production mode with development providers disabled. Credentialed CORS matched the Hostinger origin, a write/read through the live API reached Neon, and an anonymous public voice WebSocket was correctly rejected with close code 4401. The production Google callback is now registered and the live authorization flow reaches Google's sign-in page without `redirect_uri_mismatch`. Full account sign-in remains untested. See [deployment status](live-deployment.md) and the JSON verification records under `output/deployment/`.

## 20 December 2026: Local live-provider interview test

The local backend was switched to `DEV_PROVIDERS=0` with configured Gnani STT/TTS and OpenAI keys. A synthetic provider check passed OpenAI Responses and ADK, Gnani TTS, and Gnani STT. A full live integration check in isolated `output/live-interview-smoke.db` passed blueprint creation, AI voice question, speech transcription, follow-up, reconnect, evaluation, and persisted decision. No human speech was used, and the temporary synthetic WAV was removed after the check. The checks are recorded in `output/provider-check.json` and `output/live-smoke.json`.

A fresh invited five-minute assignment was created for the previously used local Google candidate identity in `output/button-audit.db`. The main frontend remains at `http://localhost:3101`, and the backend at `http://localhost:8000`; `/auth/config` confirms `development_providers:false` and `audio_recording:false`. A live human interview is ready for the user to run but has not been completed by this automated check. Provider calls consume the configured provider accounts' usage.

## 20 December 2026: Elevate Walk interview room

The candidate room now uses the dark Elevate Walk design, local Inter and Space Grotesk fonts, the existing WebGL Orb, AI-only word captions, a mirrored local camera preview, the actual interview section names and repeat/finish/end controls. The public `/preview/interview` route demonstrates placeholder questions with browser speech and a video-only camera request. It saves no answers or recordings. Actual interviews retain the existing Gnani/WebSocket voice flow; candidate speech is not rendered in the room.

Frontend lint and the production build passed. All 23 backend tests passed, including an updated mocked speech test that repeats the same question without advancing the turn, then commits pending transcription using `finish_answer`. The candidate API exposes outline names without rubric scores. `repeat_question` can synthesize the saved question after reconnect; current-question AI audio can also be replayed from transient browser memory.

Browser checks passed at 1440×900 with a 400px sidebar, at 390px with no horizontal overflow, and with reduced motion disabling animations. Preview controls passed enter, finish answer, repeat, cancel end and confirm end, with zero unhandled page errors. Cancelling browser speech during completion is guarded against overwriting the finished state. Screenshots are under `output/playwright/interview-room-*.png` and the reproducible check is `check-interview-design.js`. A Next.js unused stylesheet preload warning remains; it did not prevent rendering. New live Gnani/OpenAI quality and latency were not measured for this visual change. Production speech captions use an approximate word pace, while the browser preview uses word boundaries where available.

The integrated candidate browser flow also passed preparation, consent, voice connection, camera preview, repeat, finish-answer feedback, cancelled ending and persisted completion, with zero unhandled page errors. It used the isolated audit database, development speech/providers and synthetic devices; an expected unauthenticated HTTP 401 occurred before sign-in. The script is `output/playwright/check-interview-live-ui.js`.

The current version runs on `http://localhost:3101` because a separate older service also answers on port 3000. Deployment archives were regenerated.

## 20 December 2026: Button audit and recruiter creation fixes

The browser audit used native local services at ports 3000 and 8000, an isolated `output/button-audit.db`, development identities, synthetic media devices and development providers. No external invitations were sent and no paid provider calls were made by this audit.

- Recruiter creation passed through both interview types, changing type, blueprint generation without an invitation deadline, adding/removing sections, allocation guidance, required invitation fields, saving an invitation, inviting another candidate with a distinct assignment and returning to the dashboard.
- An expired recruiter session encountered by clicking the dashboard's Create interview link returned to that exact page after sign-in. A failed session request stayed on the intended page with a working Retry connection button. Sign-out errors remained retryable, and the production sign-out placement was clickable at a 390-pixel viewport with Evo visible.
- A simulated lost creation response was retried with the same idempotency key and returned the original saved interview ID. It did not create a second assignment.
- Candidate preparation passed device/speaker checks, same-PDF upload and re-upload, profile progression and both consent confirmations. A pending device request became retryable after 20 seconds, a late stream was stopped, and denied device access showed a useful message before a successful retry.
- Voice-room checks passed connection, cancelling the end confirmation, one-click device reconnect, mute/unmute, confirming completion and returning to the candidate dashboard. These checks used synthetic media and development speech, not live Gnani quality or latency.
- Report checks passed retrying a failed evaluation, cancelling a hiring decision, confirming a decision, persistence after reload and dashboard navigation. Evo dismiss, reopen and completed-interview navigation also passed.
- The final candidate and creation-retry scripts reported zero unhandled page errors. Expected HTTP 401 responses and deliberately aborted network requests appeared in the browser console during failure-path checks.
- Frontend ESLint and the production build passed after the fixes. Twenty-three backend tests passed after the auth configuration and saved-profile API additions. Deployment source archives were regenerated with the button fixes.

Reproducible browser scripts and screenshots are under `output/playwright/`, including `check-recruiter-buttons.js`, `check-create-recovery.js`, `check-create-retry.js`, `check-candidate-final.js`, `check-report-buttons.js`, `buttons-create-success.png`, `buttons-mobile-signout.png` and `buttons-voice-room.png`. The earlier external-service acceptance limits below still apply.

## 20 December 2026: Hostinger/AWS implementation without recordings

- Twenty-three backend tests passed. They include the existing authenticated interview and evaluation workflow, a live speech-path test with mocked providers, concurrent owner claims, three-slot admission with fourth-session rejection, slot cleanup after disconnect/cancellation, 64 audio packets with no audio/runtime database writes, text checkpoint recovery, credentialed CORS preflight and database-aware readiness.
- Migration upgrade, schema comparison, downgrade and re-upgrade passed against an isolated SQLite database. Legacy audio rows were dropped while transcript text/timestamps were preserved. No production or existing application database was migrated during these checks.
- Frontend ESLint and Next.js production build passed. The build emitted an existing parent-lockfile/root warning; no TypeScript or compilation errors occurred.
- An isolated Uvicorn instance passed the external development HTTP/WebSocket smoke workflow: recruiter assignment, PDF preparation, consent, transient audio receipt, reconnect, saved answer, background report and final recruiter decision. Recording endpoints returned 404.
- Production and development Docker Compose configurations validated. Caddy's executable validated the HTTPS/WebSocket configuration. AWS CloudFormation validated the EC2 template in ap-south-1. This was template validation only; no AWS resources were created.
- Upload archives were built from an explicit source allowlist and checked to exclude real .env files, database files, virtual environments and node_modules. The frontend archive has package.json at its root.

The Docker engine currently does not respond, so new container image builds and a running Compose stack were not verified. Existing Docker services were not changed. Current tests use isolated SQLite and mocked speech/reasoning; PostgreSQL on Neon, the actual EC2 bootstrap, public DNS/HTTPS, Google OAuth callback, external email and simultaneous live-provider latency remain deployment acceptance checks. Domain and production database settings are still needed. The existing app code's previous live-provider observations below are historical and are not a new live acceptance result.

## Historical verification before the no-recording change

The application was exercised on 19 December 2026 with Windows, Docker Desktop, PostgreSQL 17, Redis 7 and private RustFS object storage.

- Fourteen backend tests passed against PostgreSQL and Redis. They cover the authenticated workflow, recruiter self-service and workspace isolation, returning Google identities, configured shared teams, invalid Google identity rejection, PDF parsing, ownership, consent, duplicate audio, simultaneous-session denial, recovery, timer expiry, rubric arithmetic, exact quotations, type/duration constraints, idempotent creation, GitHub selection, separate speech keys, bounded blueprint repair, JSON-mode requests and mocked speech protocols.
- The external development smoke test passed through actual HTTP and WebSocket services, including S3 upload and signed download, confirmed transcript fixtures, report creation and a recruiter decision.
- An unsigned request for a stored recording returned HTTP 403.
- Browser checks exercised recruiter creation, candidate setup, resume upload, consent, microphone capture, refresh, a backend restart, completion, report viewing and decision confirmation. Media devices were synthetic.
- The final browser pass repeated invitation sign-in through the three preparation stages and a confirmed recruiter decision. It exposed and verified a fix for the shared layout remaining hidden after invitation redemption. Both consent checkboxes were required. Refresh and a backend container restart restored the current question and remaining time; the restart produced two temporary WebSocket handshake errors before automatic recovery.
- Desktop and 390-pixel mobile layouts were inspected. The mobile report and blueprint had a 390-pixel document width. The final built frontend reported zero console errors and warnings during the creation check.
- The Next.js production build, ESLint checks, Docker builds and migration checks passed.
- After live credentials were configured, the rebuilt frontend displayed accurate live-provider labels on sign-in and in the workspace. The live synthetic report loaded in the browser with its saved decision and zero console errors or warnings.
- Two public GitHub repositories were analysed through the actual GitHub API, including revision pinning and README retrieval.

## HTTP baseline

Thirty sequential authenticated requests to the interview list endpoint with two records produced median 7.134 ms, P95 21.482 ms and P99 44.373 ms on this workstation. The tail percentiles use the nearest-rank method. Raw measurements are summarised in [http-baseline.json](../output/http-baseline.json).

These observations cover one concurrent HTTP client. Live conversational response time, audible cancellation latency, STT quality, prolonged sessions and large concurrent load remain unmeasured.

## Outstanding live acceptance

Gnani STT/TTS and OpenAI Responses/ADK were subsequently checked with live credentials and synthetic input. The integrated API workflow passed live blueprint generation, question audio, transcription, a follow-up, checkpoint recovery, real evaluation, private recording retrieval and a confirmed test recruiter decision. It used development cookie identities. No human conversation or external email delivery was represented by that test.

Raw account results are in `output/provider-check.json` and `output/live-smoke.json`. The successful account check took 8.969 seconds for Responses, 11.470 seconds for ADK, and 2.117 seconds for 6.640 seconds of synthetic TTS audio. The first TTS chunk arrived in 0.616 seconds. STT transcribed the generated sample and reported 0.984 seconds of processing. These are single observations with different boundaries, not conversational latency percentiles. An earlier cold ADK check took 48.347 seconds and a combined probe timed out STT; the isolated/sequential checks passed, and framework initialization was moved off the audio event loop.

The integrated container run emitted first server audio 7.058 seconds after starting the introductory question and 2.376 seconds after starting the follow-up. Gnani reported 0.746 seconds of processing for its synthetic answer. These two server observations exclude browser playback and do not establish the end-of-speech latency targets.

Live testing exposed JSON-mode input validation and a generated zero-minute closing section. Explicit JSON input, reserved introduction/closing budgets and one bounded validation retry resolved them. Regression checks cover the failure and repair paths.

Google client credentials are configured. The local OAuth redirect and state cookie were verified. Earlier local verification found that `http://localhost:8000/auth/callback` needed to be registered. The production callback was subsequently registered; the live production redirect reaches Google's account sign-in page. Full Google browser sign-in remains pending. The application accepts any verified Google recruiter and creates a private workspace; it no longer needs a recruiter email allowlist. Callback tests use mocked Google token exchange and token verification, and verify same-domain isolation, stable returning-account access and explicitly configured shared teams. Resend needs a key and verified sender.

Local S3-compatible recording export and signed retrieval were exercised. External cloud S3, production HTTPS hosting, provider quota behaviour, evaluation calibration, adversarial prompting and soak/load tests remain acceptance work. Browser caption reveal uses approximate live PCM pacing and available development speech boundaries.

## Landing interview preview

The sage-and-charcoal landing preview was verified in the production Docker frontend. Browser checks exercised question/listening/follow-up cycling, pause/resume and reduced-motion behaviour. Desktop and mobile screenshots are in `output/playwright/interview-preview-desktop.png` and `output/playwright/interview-preview-mobile.png`. The mobile document and viewport were both 390 pixels wide. Frontend lint and the production build passed. This is a labelled, silent sample animation and does not capture microphone input.
