# elevateBox implementation plan

## Current deployment scope (20 December 2026)

The user selected Hostinger for the frontend and one AWS EC2 backend, without interview recordings. The application now processes audio transiently, saves confirmed text and checkpoints, removes recording playback/endpoints, and provides EC2/Caddy/Compose configuration with optional Redis. See [deployment instructions](deploy/aws/README.md). This choice supersedes audio-retention requirements in the historical plan below. The frontend is live at https://aiinterview.brogotyou.com; the AWS backend and Neon Postgres production branch are active and public API, CORS, database and WebSocket checks passed. The registered production OAuth callback now reaches the Google sign-in page; full browser sign-in and Resend email credentials remain pending. See [live deployment status](docs/live-deployment.md).

## Execution checklist

- [x] Implement and verify Evo session-aware dialogue, candidate/recruiter routing, assignment priority, login return, expiry, duplicate-click protection, mouse-following eyes and responsive/reduced-motion behaviour.
- [ ] Deploy Evo to the normal Docker stack after recovery of the disk-full-related Docker engine startup failure (HTTP 500); isolated preview is on port 3101.

- [x] Replace only the small voice card with a compact yellow/black Orb shifted left; verify WebGL, unchanged five bars, mobile fit, build and lint.

- [x] Match the supplied landing reference with a cream canvas, rising sage/lime bars and floating voice/result cards; verify build, lint and mobile overflow.

- [x] Add a branded AI interview preview with an animated interviewer, question/listening/follow-up states, pause control and reduced-motion support.

- [x] Inspect repository and preserve product workflow.
- [x] Add cookie sessions and Google OAuth integration.
- [x] Add durable invitation jobs and Resend integration.
- [x] Add consent and profile checks before audio transport.
- [x] Add checkpointed voice transport and session ownership.
- [x] Connect live microphone capture, AI speech playback and text checkpoint recovery.
- [x] Connect reports and final recruiter decisions.
- [x] Exercise complete flows with development providers.
- [x] Inspect desktop and mobile layouts in the browser.
- [x] Fix invitation sign-in handoff and repeat the browser workflow through a confirmed recruiter decision.
- [x] Complete deployment, architecture and API documentation.
- [x] Configure separate Gnani STT/TTS keys and OpenAI; verify synthetic live provider and integrated API workflows.
- [x] Configure Google OAuth client credentials and verify the local authorization redirect/state cookie.
- [x] Register the local and production OAuth callbacks on the Google OAuth client; the public authorization request now reaches the Google sign-in page without a redirect mismatch.
- [x] Enable recruiter self-service for any verified Google account with an isolated private workspace.
- [x] Verify recruiter self-service, account continuity, isolation and optional shared-team access in the fourteen-test backend suite.
- [ ] Verify full Google sign-in in the browser after callback registration.
- [ ] Configure Resend and verify email delivery with a verified sender.

Checked items indicate implementation progress. Test outcomes and remaining limitations are recorded below as verification proceeds.

## Verification and requirement audit

The core workflow is implemented with isolated development providers and a short synthetic live Gnani/OpenAI API workflow. Full Google sign-in, Resend delivery and operational acceptance remain open.

| Requirement group | Implementation and verification |
| --- | --- |
| Product scope and roles | Candidate and recruiter roles, required routes and focused dashboards are present. No hybrid type, practice mode, coding editor, bulk invitation or extra administrator module was added. |
| Stack | Next.js, TypeScript, Tailwind, Motion, Lucide, custom reusable controls, FastAPI, SQLAlchemy, PostgreSQL, Redis, ADK and OpenAI adapters are integrated. |
| Landing and authentication | Two role CTAs lead to authentication. Opaque HTTP-only sessions and Google state/nonce/token checks are implemented. Any verified Google recruiter receives a private workspace; optional configured memberships support shared companies. Automated Google callback checks cover returning-account continuity, isolation and invalid identities. The registered production callback reaches Google's sign-in page; full account sign-in is untested. |
| Recruiter setup | Two interview types, three experience levels, five durations, PDF/text description, conditional GitHub and deadlines are implemented. API checks cover both types and all durations. |
| Blueprint and rubric | Editable section names, time and marks, dynamic totals, immutable stored criteria and programmatic validation are implemented. Live OpenAI generation was exercised. Explicit time reservations and one bounded repair handle invalid model allocations. Broader role relevance still needs review. |
| Invitation and dashboards | Assignment and delivery job commit atomically. Creation and provider send retries use idempotency keys. Development outbox and invitation redemption were tested. Actual Resend delivery awaits a verified sender and key. |
| Candidate preparation | Local media checks, speaker confirmation, resume parsing, GitHub selection and explicit consent are connected. Browser checks used synthetic media devices and a real PDF. |
| GitHub project context | Selection is validated server-side. Context is pinned to a revision and contains bounded README, tree, dependency and source excerpts. Two public GitHub repositories were fetched successfully. No repository code is executed. |
| Consent and privacy | Consent version and timestamp precede the audio channel. Camera data stays local. Resume and GitHub gates, wrong-candidate denial and repeated consent are tested. |
| Interview room | PCM capture, timer, question captions, playback waveform, microphone activity, mute, end confirmation and completion are implemented. Browser recording and completion were exercised. |
| Speech providers | Gnani STT frame relay and incremental raw PCM TTS use documented protocols and separate service keys. Mock protocol checks and a live synthetic TTS-to-STT round trip passed. Human speech quality and quota limits remain unverified. |
| Interview intelligence | ADK/OpenAI receives job, profile, source excerpts, current section, recent turns, rolling memory and remaining time. Live introductory and follow-up questions were generated. Cold framework initialization runs off the audio event loop. Broader adaptive quality needs human review. |
| Time and memory | Server-controlled active time and absolute deadline are enforced. Recent context is bounded and the transcript is stored separately. Provider outages pause active time. Longer live sessions and provider rotation still require soak testing. |
| Interruptions | Local voice activity cancels scheduled playback. Turn identifiers suppress stale audio. Provider speech events can also interrupt generation. Real onset-to-audible-cancellation latency remains unmeasured. |
| Recovery | Durable text answer/checkpoint commits, a renewable owner lease and connection-scoped audio receipts are implemented; microphone buffers are discarded on reconnect. Automated replay and browser refresh/backend-restart recovery were tested. Partial unconfirmed recognition can require repetition. |
| Hybrid evaluation | Exact quote verification, frozen concepts, deterministic full/partial credit, coverage and insufficient evidence are implemented. Tests reject fabricated excerpts and preserve unassessed criteria. Live evidence classification still needs calibration. |
| Reports and decisions | Recruiter-only report, transcript evidence, interview-relative timestamps and confirmed human decisions are connected. The browser and API exercised a final decision. No automatic hiring action is taken. |
| Monitoring | Structured latency events, token counters, speaking/silence estimates, protected metrics and optional OTLP export are present. Provider latency and cost figures require live observations and configured prices. Full observability and load acceptance remain open. |
| Security | Cookie authentication, ownership checks, upload limits, request limits and prompt/data separation are implemented. PostgreSQL parameter values are hidden from SQL errors. Production penetration and adversarial testing remain open. |
| Database and deployment | Alembic revisions were applied and checked on SQLite and PostgreSQL. Dockerfiles and local Compose are supplied. Production hosting requires HTTPS, credentials, managed secrets and operational load verification. |
| UI verification | Desktop recruiter creation and the candidate flow were exercised. A 390-pixel report layout had a 390-pixel document width. The clipped mobile blueprint fields were corrected. Reduced-motion handling is included. |

Automated checks include the complete cookie-authenticated flow, invitation ownership, real PDF extraction, audio acknowledgement and recovery, deterministic scoring, quote validation, both interview types, duration options, idempotent creation, GitHub selection and speech-adapter protocol fixtures. Browser transcript fixtures and synthetic devices are test inputs. They do not establish live conversation quality.

Outstanding acceptance work includes full Google sign-in, Resend delivery, prolonged and concurrent voice sessions, conversational fairness and prompt-injection evaluation, precise caption timing calibration, and measured voice latency targets. The scalability roadmap records work needed before high concurrent load. These limits also appear in the README.

Historical verification before the no-recording change used built containers with PostgreSQL, Redis and private RustFS recording storage. Both the external development workflow and a short synthetic live Gnani/OpenAI workflow passed, including signed S3 retrieval. The authenticated HTTP baseline, provider observations and browser evidence are documented in `docs/verification.md`. The frontend uses port 3100 in this checkout to avoid an existing application reserving port 3000. Cloud S3 verification remains separate from the tested local S3-compatible service.

## Historical original plan

Recording and object-storage requirements below are superseded by the current deployment scope.

Build one complete first-round interview from recruiter setup through a human hiring decision. The first engineering milestone is a measured, recoverable five-minute voice interview. The same session, timing and evidence contracts will support longer interviews and both interview types.

## 1. Establish the foundation and prove the voice path

- Start from the empty workspace with a Next.js, React and TypeScript frontend, a modular Python/FastAPI backend and a background worker built from the same Python codebase. Use SQLAlchemy migrations with PostgreSQL, Redis for active sessions and queueing, private S3-compatible object storage for files and audio, and Docker Compose for local development.
- Before writing a Gnani adapter, consult the official Gnani STT and TTS documentation. Verify account access, authentication, supported codecs, sample rates, streaming, cancellation and quotas with a short consented audio sample. Record the working settings and any limitations. Keep provider credentials on the server. Use an alternative for an affected speech capability only after documenting the exact blocker and testing the replacement.
- Build a browser-to-browser-audio round trip through Web Audio, an authenticated FastAPI WebSocket, Gnani STT, a Google ADK interview agent using OpenAI, and Gnani TTS. Timestamp end of candidate speech, final transcript, first model token and first audible reply. Test on headphones and speakers to catch echo-triggered interruptions early.
- Develop the voice path against a test fixture while the recruiter screens are being built. If credentials are unavailable, isolate provider doubles behind an explicit development setting. Production startup must require real providers.

**Exit check.** A tester can consent, answer a question, interrupt the spoken follow-up and hear a response to the latest answer. Capture a trace and record which providers ran before using this path as an integration baseline.

## 2. Define durable records and access boundaries

| Records | Responsibility |
| --- | --- |
| Organisation, user, membership, login session | Store company identity, Google subject, verified email and authorised role. Resolve recruiter access through stored membership. |
| Interview configuration, blueprint version, sections, rubric concepts | Store the job requirements, priorities, section budgets and scoring rules. Freeze the approved version when inviting a candidate so the interview and report use identical criteria. |
| Invitation, assignment, delivery job | Bind one expiring, hashed invitation token to the invited email, organisation, blueprint and deadline. Persist the assignment and delivery request in one transaction. |
| Candidate profile, uploaded file, selected project, consent | Keep extracted context with its source, private file references, selected repository revisions, consent version and timestamp. |
| Interview session, turn, transcript segment, audio segment, checkpoint | Track server time, session owner, event sequence, speaker, question, progress, agent memory and acknowledged audio offsets. Separate provisional speech recognition from confirmed turns. |
| Evidence, score breakdown, evaluation report, recruiter review | Link every assessed concept to the frozen rubric and original evidence. Store the calculated score, coverage, verification and final recruiter decision separately. |

Use PostgreSQL as the durable source of truth. Redis accelerates session lookup and coordinates active workers. Give uploads, audio segments, invitation sends and evaluation jobs stable identifiers so retries can reuse the original operation. Enforce assignment ownership and organisation scope on HTTP, WebSocket, report and media access.

Implement Google OAuth with verified-email checks, state validation, protected routes and secure HTTP-only session cookies. Selecting a role on the landing page determines the sign-in destination. Any verified Google recruiter gets a private organisation tied to its Google account identity. Persist a default hiring-team name without adding an onboarding screen. Optional configured memberships can explicitly group recruiters into a shared company.

## 3. Deliver recruiter setup and candidate invitations

| Route | Implementation |
| --- | --- |
| `/` | Use the headline “Interviews that go beyond the resume.” and the supplied subheading. Provide exactly **Candidate** and **Recruiter** as primary actions. Show an interactive, illustrative voice exchange that demonstrates personalised questioning. |
| `/auth` | Complete Google sign-in and restore the intended dashboard or invitation context. Validate the signed-in candidate's verified email on invitation redemption. |
| `/recruiter/dashboard` | Lead with **+ Create Interview**. Show Pending Interviews, Completed Interviews and Awaiting Review. A completed interview enters Awaiting Review once its report is ready and leaves that review queue after the recruiter decides. Show the candidate, role, type, deadline, status and available score, recommendation and report action. |
| `/recruiter/interviews/create` | Select Technical or Non-Technical, then collect job role, experience, job description as text or PDF, duration and deadline. Offer exactly Fresher, Mid-Level and Senior, and 5, 10, 15, 20 and 30 minutes. Show the GitHub requirement toggle only for Technical and clear it if the type changes. |
| `/candidate/dashboard` | Query assignments by verified identity and show exactly Upcoming Interviews and Completed Interviews. Cards show company, role, type, duration, deadline and applicable GitHub requirement. Offer Start or Resume for eligible sessions and mark expired assignments with the action disabled. Use the brief's exact unassigned empty-state message. Keep evaluation data in recruiter-only responses. |

1. Validate and extract job-description PDFs. Generate a role-specific blueprint and rubric from the job description, experience, type, duration and GitHub requirement. Short interviews should cover fewer high-priority criteria. Redistribute project time and marks when GitHub is disabled.
2. Present the blueprint as an editable timeline with marks distribution. Support adding, removing and renaming sections, editing time and marks, and recalculating totals immediately. Preserve unscored introduction and closing sections. Validate role relevance, positive section durations, exact total duration and exactly 100 available marks on the server before sending.
3. Place one candidate email field below the blueprint. **Send Interview Invitation** saves the assignment and queues one Resend email containing company, role, type, duration, deadline, resume requirement, applicable GitHub requirement and the secure link. Retry transient delivery failures with the same idempotency key. Derive both dashboards from the saved assignment.

**Exit check.** Create a five-minute non-technical interview from a pasted description and a technical interview from a PDF. Edit the allocations, send each invitation and verify that the intended Google account sees it. Exercise wrong-email, expired-link and cross-organisation access cases.

## 4. Build the three candidate preparation stages

| Route | Candidate experience and server contract |
| --- | --- |
| `/candidate/interview/[id]/setup` | Request local camera and microphone access. Display camera preview, real microphone activity, ambient-noise guidance, speaker sample with audible confirmation, and connection stability measured with timed requests. Require a functioning camera before continuing. Device tests keep audio and video local and release unused tracks. |
| `/candidate/interview/[id]/profile` | Require a resume PDF. Extract education, skills, projects, experience, responsibilities and achievements. For a technical interview with GitHub enabled, validate the profile and list public repositories through the GitHub REST API. Show name, description, language, identifiable technologies and a selection counter. Require two selections when available. Accept the available projects when fewer exist and distinguish an empty profile from a failed fetch. |
| `/candidate/interview/[id]/consent` | Explain the AI interviewer, audio recording, transcription, evaluation, hiring-team report, local-only camera preview and actual retention policy. Require explicit checkboxes before enabling **Begin Interview**. Persist the version and timestamp before authorising any interview audio ingest, transcription or recording. |

Analyse only selected repositories. Read bounded README, directory, dependency and relevant source files at a recorded revision. Use those sources to ground questions about design and implementation. Attribute contributions only when identifiable. Never execute repository code or use popularity metrics in scoring. Validate PDF signatures and sizes, restrict repository fetches to GitHub, and treat extracted material as untrusted data.

**Exit check.** Test denied device permissions, an unreadable PDF, GitHub rate limiting, profiles with zero, one and several public projects, and a direct attempt to enter the room before consent. Confirm that setup sends no microphone or camera media to the server.

## 5. Implement the timed, adaptive interview

- **Room.** At `/candidate/interview/[id]/room`, show company, role, remaining time, connection and recording status, current section, progress, AI question and animation, microphone activity and local camera preview. Provide microphone control, camera status and a confirmed End Interview action. Prompt for camera recovery if the track disconnects. Keep video entirely local.
- **Voice transport.** Use sequenced audio frames with session, turn and generation identifiers. Enable echo cancellation and noise suppression. Use voice activity detection with end-of-turn detection that tolerates thinking pauses and short acknowledgements. Stream transcription, model output and incremental synthesis as provider capabilities allow. Bound audio buffers and propagate backpressure.
- **Barge-in.** On genuine candidate speech, silence browser playback immediately, clear queued output, cancel pending generation and switch to listening. Drop late chunks from the cancelled generation at both ends. Continue capturing the candidate's answer and use the newest confirmed response for the next turn.
- **Captions and motion.** Reveal only AI speech in sync with playback. Keep the current question through answering, thinking, interruption and reconnection. Replace it when the next question arrives. Drive AI speaking animation from actual playback amplitude and frequency, and the separate candidate indicator from actual microphone activity. Represent idle, listening, thinking, interrupted, reconnecting and completed states. Candidate transcripts stay server-side.
- **Agent.** Give Google ADK the frozen blueprint, remaining time, current criterion, resume and selected project excerpts, recent turns, prior questions and unresolved claims. Keep rolling summaries and retrieve relevant evidence while archiving the complete transcript separately. Ask one question at a time. Probe a concrete claim or trade-off, ask for clarification on inconsistencies, then move on when evidence or time warrants. For non-technical roles, probe job-specific scenarios, reasoning and professional experience.
- **Timing.** The backend owns elapsed active time, section budgets and the absolute invitation deadline. Synchronise the room timer to server snapshots. Reserve time for closing, skip lower-priority probes when needed, and stop at the earlier of the active-time limit or deadline. Distinguish interrupted or unassessed work in the report.

**Exit check.** Run both a technical project discussion and a non-technical scenario. Review relevance, follow-up quality, time spent per section, audible cancellation and caption persistence. Delayed provider output from an old turn must never play over the current one.

## 6. Recover sessions and complete them exactly once

1. Checkpoint consent, current question and section, remaining time, responses, selected projects, memory, evidence references and last acknowledged audio segment after meaningful events. Acknowledge durable input only after its storage succeeds. Track playback progress separately from input acknowledgements.
2. Give each running interview a renewable ownership lease and a generation number that prevents an old worker from committing after takeover. On reconnect, revalidate identity, consent and deadline, claim the session, then restore the last confirmed checkpoint. Resume an unfinished answer and preserve the current question. Account for genuine technical downtime separately from active interview time.
3. Display the specified reconnection message. Once connected, briefly reorient the candidate using the recovered topic. Apply bounded retries to temporary provider errors. During deployment, drain connections and checkpoint before releasing worker ownership.
4. On manual end, timer expiry or normal closing, finalise confirmed evidence and enqueue a single evaluation job transactionally. Serve `/candidate/interview/[id]/complete` with completion confirmation and a return to the dashboard. Surface report processing and readiness on the recruiter side.

**Exit check.** Exercise refresh, tab and browser closure, temporary network loss, WebSocket loss, backend restart, deployment drain, provider interruption and simultaneous tabs. Compare stored turns, audio offsets, remaining time and evaluation count before and after recovery.

## 7. Generate an auditable evaluation and support recruiter review

- Freeze expected concepts, maximum marks, weights and partial-credit rules with the approved rubric. The evidence extractor classifies each concept as demonstrated, partial, incorrect, assessed but undemonstrated, or insufficient evidence. Store the question, actual answer, transcript segment and character span, speaker, and audio timestamps. Verify quoted text against the stored segment before publishing a claim.
- Calculate full-coverage scores in backend code as the sum of each scored section's `(earned marks / maximum marks) × section weight`, with weights summing to 100. Unscored sections contribute no marks. For incomplete coverage, display earned points alongside assessed points available and coverage against the full blueprint. For example, 48 points earned from 60 assessed points gives 80% on assessed material and 60% coverage. Suppress a numeric score when nothing was assessed. Missing critical evidence requires manual review.
- At `/recruiter/reports/[id]`, show the candidate overview, interview details, score, coverage and rationale for one advisory outcome from the brief. Summarise strengths, gaps, practical reasoning and applicable project understanding. Each assessed question exposes the answer, expected and demonstrated concepts, omissions, marks, explanation, verified excerpt and timestamped playback through a short-lived signed URL.
- Base evaluation only on job-relevant demonstrated knowledge and reasoning. Exclude protected characteristics, accent, pitch, speaking speed, nervousness, camera behaviour and environment. Keep candidate material outside instruction channels and restrict agent tools so candidate input cannot reveal hidden rubrics or alter marks. The recruiter reviews evidence and confirms **Proceed to Next Round** or **Do Not Proceed**. Record the reviewer and time.

**Exit check.** Use hand-scored examples for full, partial, interrupted and zero coverage. Recompute scores independently, seek to cited audio and verify each excerpt. Check that advisory outcomes never trigger a hiring action and that candidates cannot retrieve reports or recordings.

## 8. Verify the product and prepare delivery

| Workstream | Release evidence |
| --- | --- |
| Design and accessibility | Use the specified palette, Geist or Inter, an original elevateBox logo, Tailwind, customised shadcn/ui, Lucide and Motion. Check keyboard navigation, responsive layouts, reduced motion, live device feedback, loading, empty, error and success states. Exercise every form and action. |
| Workflow tests | Run browser tests from both landing CTAs through invite, preparation, consent, live interview, completion and recruiter decision. Cover all five durations, technical GitHub on/off, non-technical visibility, blueprint edits, email delivery, unassigned dashboard, device checks, captions, barge-in and every recovery case above. Use development doubles for repeatability and real-provider smoke tests for integration evidence. |
| Privacy and reliability | Verify tenant and candidate isolation, private storage, signed audio access, input validation, rate limits, redacted logs and retention-based deletion of source files, audio, transcripts and derived records. Exercise duplicate jobs, upload retries and provider timeouts. |
| Internal observability | Use OpenTelemetry and structured logs to measure active/completed sessions, duration, talk time by speaker, silence, follow-ups, interruption success, completion and recovery rates. Track STT processing, LLM first token, TTS first audio, end-to-end latency, failed segments, disconnects, provider errors, token usage and estimated cost per interview. |
| Performance and scale | Target median end-of-speech to audible reply **under 1.5 s**, P95 **under 3 s**, speech onset to playback cancellation **under 300 ms**, and restored connection to usable session **under 5 s**. Publish measured P50/P95/P99 with sample size, concurrent sessions, provider, network and test environment. Load-test WebSocket handling separately from provider-limited end-to-end runs. |
| Handoff | Deliver working frontend, backend, workers, migrations, Compose and `.env.example`. Include API and WebSocket contracts, architecture and entity-relationship diagrams, setup, deployment, testing and recovery instructions, provider decisions, trade-offs, known limitations and measured results in the project documentation. |

For the 10,000-concurrent-interview roadmap, begin with stateless APIs, pooled database connections, leased session workers, asynchronous audio storage and separate email and evaluation queues. Measure connection, bandwidth, queue and provider bottlenecks under increasing load. Use the results to size gateway and worker replicas, set provider concurrency limits and circuit breakers, and plan graceful draining. Report the highest verified load alongside any proposed capacity increases.
