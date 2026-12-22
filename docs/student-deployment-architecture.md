# Hostinger frontend and AWS backend: no recordings

Updated on 20 December 2026. The frontend and AWS backend are live at https://aiinterview.brogotyou.com and https://api.aiinterview.brogotyou.com. See [live deployment status](live-deployment.md). The target is 10,000 total users. The repository and deployment configuration now set a ten-interview admission limit; the live process still uses three until it is restarted. Ten is not a measured capacity guarantee.

## Starting architecture

```mermaid
flowchart TB
  Browser[User browser]
  Frontend[Hostinger: Next.js at example.com]
  API[AWS EC2: Caddy and one FastAPI process at api.example.com]
  PG[(Neon PostgreSQL)]
  STT[Gnani live STT]
  LLM[OpenAI reasoning]
  TTS[Gnani live TTS]
  Redis[(Optional Redis: HTTP rate counters)]
  Browser -->|Load website| Frontend
  Browser <-->|HTTPS API and WSS voice, direct| API
  API -->|Confirmed text and checkpoints| PG
  API <--> STT
  API <--> LLM
  API <--> TTS
  API -.->|Only if configured| Redis
```

One backend codebase contains authentication, interview management, provider adapters, live voice orchestration and background report jobs. Live audio passes through bounded memory queues. No interview audio is written to PostgreSQL, files, S3 or another object bucket. Report playback and signed recording endpoints have been removed. Candidate camera data remains a local browser preview.

| Component | Initial implementation |
| --- | --- |
| Frontend | Hostinger Node.js hosting, Next.js build/start, public backend URL supplied at build time. |
| Backend | One EC2 t3.small starting allocation, Caddy HTTPS/WSS proxy, one FastAPI/Uvicorn process. |
| Database | Neon PostgreSQL with TLS, a bounded connection pool and short-lived sessions. Plain PostgreSQL URLs are normalised to the installed psycopg driver. |
| Background jobs | In-process asynchronous loop; database operations are run in threads away from the audio event loop. |
| Admission | MAX_ACTIVE_INTERVIEWS defaults to 10. Additional candidates receive close code 4429 and retry after ten seconds. |
| Redis | Optional shared HTTP rate limiting only. Disabled in the production example. Voice admission is currently process-local. |
| Monitoring | Database-aware /ready endpoint, protected /internal/metrics, bounded logs and provider latency/token metrics. |

## Domain routing

Keep the registrar and DNS at Hostinger. Point the root/frontend hostname to Hostinger hosting, and create an api A record pointing to the EC2 Elastic IP. The browser loads the app from Hostinger and connects directly to AWS for voice. Hostinger's inbound WebSocket restrictions do not affect this connection. Both origins need HTTPS certificates. [Hostinger DNS routing](https://www.hostinger.com/support/8907694-how-to-create-a-subdomain-without-a-hosting-plan-at-hostinger/).

The frontend origin and API origin share the same registrable domain but are different origins. Credentialed CORS allows the exact canonical frontend origin. WebSocket origin checks are separate. Login uses a Secure, HttpOnly, host-only cookie with SameSite=Lax. Register the API's exact /auth/callback URL with Google. Provider and database credentials stay on EC2. Only NEXT_PUBLIC_API_URL goes into the frontend build.

The app is not a static export: Hostinger must run the Next.js Node.js build. See the complete [deployment instructions](../deploy/aws/README.md), [EC2 template](../deploy/aws/ec2.yaml), [production Compose file](../deploy/aws/compose.yaml) and [backend settings example](../deploy/aws/.env.example).

## Voice, text persistence and recovery

1. Authenticate the candidate and validate assignment, consent, deadline and available admission capacity.
2. Claim the interview's database ownership lease. Load only bounded resume, project and recent-turn context.
3. Stream microphone PCM16 at 16 kHz to Gnani through a bounded in-memory queue. A receipt acknowledges transport acceptance only; no audio is stored.
4. Use confirmed transcription as input to OpenAI, then stream generated Gnani TTS audio to the browser. Interruptions cancel stale generation/playback.
5. Commit confirmed text answers and turn state atomically. Store interview-relative elapsed_seconds for transcript review, not audio seek links.
6. Save timer/question checkpoints about every two seconds, renewing ownership to expire 15 seconds after the last renewal. Clean disconnect releases ownership immediately.
7. On reconnect, recover confirmed text and question state but discard microphone packets. Each new connection starts sequence zero and the candidate may need to repeat unfinished speech.
8. At completion, save a pending report job. Generate the report in the background without blocking voice database work on the event loop.

Confirmed answers commit immediately. All voice persistence runs in bounded database connections through cancellation-aware thread calls; transactions finish before their caller releases ownership. A migrated database contains no audio_segments table.

Consent version 3 explicitly covers live speech processing, transcription, saved answers and evaluation without interview recording. Retention cleanup applies to interview text and related database records. Migration 8b94e012ac31 drops legacy audio storage permanently while retaining transcript turns. Historical external exports are outside the database migration.

Gnani and OpenAI provider quota/latency acceptance remains account-specific. The speech adapter requests a five-minute STT no-speech timeout and renews provider streams before their 15-minute limit. The external providers' own data-handling terms are separate from this application's no-recording behaviour.

## Growth path

Keep the first deployment at one application process and one EC2 instance. Its local admission cap is not safe to treat as a global cap across multiple processes. Redis currently backs HTTP counters only.

The planned architecture targets 10,000 concurrent interview users. When a candidate starts an interview, a load balancer routes their connection to one of several backend servers. Each server handles a portion of the live sessions. Active connections, memory use and response delays guide when to add more servers. This target still requires implementation and load testing.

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

Before enabling replicas, implement shared admission, move jobs out of API startup and add durable report job claims. Keep PostgreSQL authoritative for session ownership and confirmed progress. A socket stays attached to its accepting server; new/recovered sockets can reach another server using saved state. Configure heartbeats, connection draining and proxy idle timeouts. ALB supports WebSockets natively. [AWS ALB support](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html).

Measure event-loop delay, open sessions, memory, database pool waits, provider errors and end-of-speech to first-audio latency. Derive safe per-instance admission from those measurements; scaling by CPU alone misses provider and connection limits. Additional servers do not increase Gnani/OpenAI account quotas. A larger PostgreSQL plan or RDS can be added when retention, throughput and budget require it.

## Budget and validation

The current allowance is approximately USD 120 over 92 days, or about USD 1.30 per day before existing AWS usage. This is a credit envelope, not a hosting quote. Start with one small EC2 instance, gp3 disk, public IPv4 and bounded logs. Keep the managed PostgreSQL free allowance within its limits. No S3, load balancer, managed cache or RDS is provisioned initially. Direct Gnani and OpenAI calls are billed separately from AWS credits.

The current change passes 23 backend tests, including bounded admission, no audio-frame database writes, recovery, cross-origin preflight and migration checks. Frontend build/lint and the isolated development HTTP/WebSocket smoke workflow passed. The EC2 CloudFormation template and Compose configuration have been validated. See [verification](verification.md) for operational limits. These checks do not establish 10,000-user burst capacity, ten simultaneous live-provider sessions or performance at the configured admission limit.
