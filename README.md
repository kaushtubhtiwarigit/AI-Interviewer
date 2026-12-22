# elevateBox

elevateBox provides recruiter interview setup, candidate preparation, a voice room with durable session recovery, evidence-based evaluation and a final recruiter decision. The application has an explicit development mode for exercising the workflow before provider credentials are supplied.

## Scalable architecture

elevateBox has a scalable architecture roadmap targeting **10,000 concurrent interview users**. In the planned deployment, when a candidate starts an interview, their connection is routed through a load balancer to one of several backend servers. Each server handles a portion of the live sessions, and more servers can be added as demand grows.

Monitoring tracks active connections, memory use and response delays to guide when to add backend capacity. Each live WebSocket stays connected to its assigned server; added servers accept new sessions.

The combined diagram also shows the interview services behind those servers: PostgreSQL for confirmed answers and recovery checkpoints, planned Redis coordination, Gnani speech recognition and synthesis, ADK/OpenAI reasoning, GitHub project analysis, and separate report workers. Live audio passes through bounded memory queues without being saved as a recording.

```mermaid
flowchart TB
  Candidate[Candidate browser] -->|HTTPS website| Frontend[Next.js frontend on Hostinger]
  Candidate <-->|HTTPS and WebSocket voice| ALB[AWS Application Load Balancer]

  subgraph API[FastAPI backend servers]
    API1[Backend server 1: live sessions]
    API2[Backend server 2: live sessions]
    API3[Additional backend servers as demand grows]
  end

  ALB <--> API1
  ALB <--> API2
  ALB <--> API3

  API <--> Redis[(Redis: planned shared admission and coordination)]
  API --> PG[(PostgreSQL: confirmed answers and checkpoints)]
  API <-->|Streamed audio| Gnani[Gnani STT and TTS]
  API --> ADK[Google ADK interview agent]
  ADK --> OpenAI[OpenAI reasoning]
  API --> GitHub[GitHub project analysis]

  API --> Jobs[Durable report jobs]
  Jobs --> Worker[Separate background workers]
  Worker --> PG
  Worker --> OpenAI

  API1 -.-> Metrics[Monitor active connections, memory and response delays]
  API2 -.-> Metrics
  API3 -.-> Metrics
  Metrics --> Scale[Scaling decisions: add backend capacity]
  Scale -.-> API3
```

**Deployment status:** this diagram shows the planned scaling architecture. The current deployment uses one EC2 instance and one API process. The repository admission limit is ten; the last recorded live limit is three pending a backend restart. Supporting 10,000 concurrent interviews still requires shared admission, separate durable workers, sufficient database and provider capacity, and load testing. It is a design target, not verified capacity. See the [architecture and scaling roadmap](docs/architecture.md) for details.

## Run locally

Use Python 3.12 or 3.13 and Node.js 24. From the repository root, copy `.env.example` to `backend/.env`. Leave `DEV_PROVIDERS=1` for the local workflow.

In a backend terminal, run the following from `backend`.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In another terminal, run the following from `frontend`.

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. Candidate and recruiter login proceed automatically to Google. For the local test workflow, open `/auth?role=recruiter&mode=development` and use the labelled development sign-in. Create an interview for `candidate@example.com`, generate and edit its blueprint, and send the invitation. Development delivery creates an outbox link on the confirmation screen.

Sign out and follow that link with `&mode=development` appended to sign in as the development candidate. Complete device checks, upload a text-based resume PDF and give consent. The room asks for device access, streams microphone PCM and opens a resumable WebSocket. Refresh or temporarily disconnect to exercise recovery. End the interview through the confirmation dialog. Sign back in as recruiter, open the report and confirm a decision.

Development speech uses the browser's speech synthesis and recognition services. Recognition availability depends on browser support and service access. Live microphone capture uses Web Audio; interview audio is not saved. Development questions are fixtures and development reports explicitly retain insufficient evidence. Keep production candidate data out of the development environment.

## Docker and PostgreSQL

```powershell
docker compose up --build -d
```

The Compose file provides PostgreSQL, the API and frontend, with Redis behind an optional `redis` profile. PostgreSQL is available on localhost port 5433 and optional Redis on port 6380. Application ports are 3000 and 8000. PostgreSQL has a persistent volume. No object storage service is used. Leave `REDIS_URL` empty initially; to opt in, set `REDIS_URL=redis://redis:6379/0` and start with `docker compose --profile redis up --build -d`. Stop existing processes using ports 3000 and 8000 before starting the application containers.

This checkout's local `.env` sets `FRONTEND_PORT=3100` because another Docker application reserves port 3000. Its running Compose frontend is at http://localhost:3100. The backend remains at http://localhost:8000. Changing `FRONTEND_PORT` also updates the backend's allowed frontend origin and invitation links.

The current checkout has `DEV_PROVIDERS=0` and server-side Gnani, OpenAI and Google client credentials configured. Speech and reasoning use live providers. Development cookie sign-in remains available for isolated workflow checks. Interview links can be shared manually; email delivery is outside the project scope.

The API creates tables automatically in development. For a fresh managed database, run migrations before starting the service. An existing database whose tables were created automatically needs its schema checked before adopting the Alembic baseline with `alembic stamp head` and `alembic check`.

```powershell
cd backend
$env:DATABASE_URL='postgresql+psycopg://user:password@host/elevatebox'
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic check
```

`backend/requirements.lock.txt` records the Windows environment used during development. The Docker image installs the platform-independent requirements file.

## Configure real integrations

Set `DEV_PROVIDERS=0` in the backend environment to activate the real speech and reasoning paths. Credentials stay on the server.

| Integration | Settings and behaviour |
| --- | --- |
| OpenAI | `OPENAI_API_KEY` and `OPENAI_MODEL`. Responses API generates blueprints and extracts evaluation evidence. Google ADK with LiteLLM orchestrates the interview agent against the configured OpenAI model. |
| Gnani | Set `GNANI_STT_API_KEY` and `GNANI_TTS_API_KEY`, or a shared `GNANI_API_KEY`. Service-specific keys take precedence. `GNANI_TTS_VOICE` and `GNANI_LANGUAGE` select speech settings. Prisma STT receives mono PCM16 at 16 kHz. Timbre TTS streams raw PCM back through the server. A provider stream is renewed before its session limit. |
| Google | Register a web OAuth client with `GOOGLE_REDIRECT_URI`. Set the client ID and secret. The callback validates state, nonce, signature, audience and verified email. |
| Recruiter access | Any verified Google account choosing Recruiter can sign in. Its first sign-in creates a private workspace tied to the Google account identity; a shared email domain does not share interviews. The workspace name defaults to the recruiter's hiring team. Optional `RECRUITER_MEMBERSHIPS` and `ORGANISATIONS` maps can explicitly group recruiters into a shared company, for example `{"recruiter@company.example":"company-a"}` and `{"company-a":"Company A"}`. |
| GitHub | Public repositories can be retrieved without a token. Set `GITHUB_TOKEN` for an appropriate read-only API allowance. Selected project context is pinned to a revision and includes bounded directory, dependency and source excerpts. |
| Monitoring | Set `METRICS_TOKEN` for the protected internal metrics endpoint. Redis backs request limiting when `REDIS_URL` is set. |

The Gnani adapters follow the published STT and TTS WebSocket protocols. Live speech must be checked against the account's enabled models and quotas before use with candidates. [Gnani STT](https://docs.gnani.ai/api/STT/stt-websocket), [Gnani TTS](https://docs.gnani.ai/api/TTS/tts-websocket)

Register the exact callback for each environment in the OAuth client's **Authorized redirect URIs**. The production callback `https://api.aiinterview.brogotyou.com/auth/callback` is registered and the live app reaches Google's sign-in page. Local development uses `http://localhost:8000/auth/callback`. Recruiter sign-in needs no email allowlist or separate company setup.

## Deployment

The implemented Hostinger/AWS configuration is in [deploy/aws](deploy/aws/README.md), including an EC2 CloudFormation template, Caddy HTTPS/WebSocket proxy, migration service and optional Redis profile. Use [frontend/.env.production.example](frontend/.env.production.example) for the frontend public URL.

Migration `8b94e012ac31` permanently drops legacy audio segments and preserves transcript turns. Apply migrations before starting this version against an existing database. Fresh development databases use the current text-only schema.

Build the two Dockerfiles and deploy behind an HTTPS reverse proxy that supports WebSocket upgrades and connection draining. Serve the frontend and API under the same site, configure the exact public frontend origin and backend URL, and register the public Google callback.

Set `ELEVATEBOX_MODE=production`, `DEV_PROVIDERS=0`, a PostgreSQL URL and the provider credentials. Optional recruiter membership maps support shared company access. Production disables development sign-in and test identity headers and requires database migrations. The cleanup job removes expired interview text and related database records hourly, according to `RETENTION_DAYS`. No microphone audio is retained.

The current Compose file binds its services to localhost and uses development passwords. Create a deployment-specific configuration with managed secrets, database backups, private networking and suitable resource limits before hosting it.

## Verification

Run backend checks from `backend`.

```powershell
.\.venv\Scripts\python.exe -m unittest -v
```

To run the API checks against an isolated PostgreSQL test database and Redis, set `TEST_DATABASE_URL` and `REDIS_URL` before that command. The tests create their own interview records. Use a dedicated test database.

Run `npm run build` and `npm run lint` in `frontend`. Browser test scripts and screenshots are under `output/playwright`. The browser exercise uses synthetic devices and test accounts. Backend speech adapter tests mock the provider connection.

With the development application running, `python smoke.py` from the backend folder exercises the actual HTTP and WebSocket services, including invitation, consent, transient voice, checkpoint recovery, report and decision. It refuses to run against live providers. `python measure_http.py` records a small authenticated HTTP baseline under `output/http-baseline.json`. It measures the list endpoint, with one concurrent client.

`python check_live_providers.py` performs small live OpenAI Responses/ADK and Gnani TTS/STT calls with synthetic speech. It reads the root `.env` and writes `output/provider-check.json`. With `ELEVATEBOX_MODE=development` and `DEV_PROVIDERS=0`, `python live_smoke.py` synthesizes speech in memory and exercises lobby prewarming, live blueprint generation, question audio, transcription, a follow-up, reconnect recovery, report, removed-recording endpoint checks and a test recruiter decision. These checks use development identities and do not establish Google login or human conversation quality.

The candidate room warms a short greeting and the first question in parallel. Start interview becomes available when the greeting is ready, without waiting for first-question audio; greeting synthesis falls back to browser speech after five seconds. Follow-ups use the completed answer, role, resume and selected projects, with a 2.5-second reasoning limit and a topic-specific fallback. The greeting and questions use one resumed playback context, with per-message speech identifiers to keep captions and audio together. Microphone echo is suppressed during AI speech. Question numbers count actual new questions and survive reconnects; repeats and reminders retain the current number. After a follow-up limit is reached, the interviewer asks another main question while topic time remains. A short closing reserve keeps natural completion near the configured duration, and both natural and manual completion return the candidate to their dashboard. Interview phases, total time, topic time, follow-up limits and closing are controlled by the API. A section may set `allotted_seconds`; otherwise its `minutes` value is used. The section times must add up to the interview duration. Prewarmed audio is kept in process memory for 10 minutes, so run one API worker for the local demo; a shared cache is needed before distributing voice sessions across multiple API instances. Overall speech latency still depends on browser audio and provider/network latency.

See [IMPLEMENTATION.md](IMPLEMENTATION.md) for the progress checklist and requirement audit, [architecture](docs/architecture.md) for system and database diagrams, and [API contracts](docs/api.md) for the WebSocket protocol and recovery semantics.

The [verification record](docs/verification.md) lists the exercised flows, measured HTTP baseline and remaining live acceptance checks.

## Current verification limits

The development workflow has been exercised through browser microphone capture, refresh, backend restart, report viewing and a final decision. Automated tests also submit transcript fixtures, reject fabricated quotations, verify deterministic scoring and deny cross-candidate access.

Live Gnani STT/TTS and OpenAI Responses/ADK passed synthetic account checks and a short integrated API workflow. Recruiter self-service, returning-account continuity and workspace isolation passed automated checks with mocked Google token exchange and verification. The production Google callback is registered and reaches Google's sign-in page; full account sign-in remains untested. Interview recording and S3 export have been removed. Conversation latency targets, interruption timing, human speech accuracy, fairness calibration and large concurrent load have not been established. Browser caption word timing uses the playback clock and approximate pacing for live PCM, with speech boundaries when available in development.

The runtime processes microphone frames in bounded memory without database writes per frame. Confirmed text and checkpoints persist through database operations run away from the audio event loop. `MAX_ACTIVE_INTERVIEWS` defaults to ten per API process; Redis currently supports shared HTTP rate limiting, not global voice admission. Multi-instance voice admission and durable worker separation remain growth work. In-flight, unconfirmed recognition can require the candidate to repeat a partial response after a provider failure. Natural-language relevance of recruiter-edited sections and comprehensive adversarial evaluation tests remain validation work.

## Evo companion

Evo uses the existing cookie session and assigned interviews to guide visitors, candidates and recruiters. See [Evo implementation and verification](docs/evo.md). The final code passed production build, lint, navigation checks and isolated browser flows. The temporary preview at http://localhost:3101 uses a separate test database; normal Docker deployment is currently blocked by its engine returning HTTP 500 after disk exhaustion.

## Recruiter workspace redesign

The new dashboard is at `/recruiter/dashboard`, with a separate sample-data preview at `/preview/recruiter`. Create interview now opens a three-step wizard with immediate editable blueprints, streamed role-specific refinements and bounded model work. See [recruiter redesign and verification](docs/recruiter-redesign.md) for the workflow, API additions, timings and browser checks. Set `OPENAI_BLUEPRINT_MODEL` to select the compact blueprint model independently of live interview reasoning.
