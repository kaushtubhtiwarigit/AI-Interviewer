# Architecture and engineering trade-offs

The [Hostinger frontend and AWS backend deployment](student-deployment-architecture.md) is implemented as a deployable single-server configuration without interview recordings. See [deployment instructions](../deploy/aws/README.md). Public deployment and measured live capacity remain acceptance work.

## Planned architecture for 10,000 concurrent interview users

When a candidate starts an interview in the planned deployment, their connection is routed through a load balancer to one of several backend servers. Each server handles a portion of the live sessions. More backend servers can be added as demand grows, guided by active connections, memory use and response delays. Existing WebSocket sessions remain attached to their assigned server while additional servers accept new sessions.

The integrated view connects this scaling flow to PostgreSQL recovery checkpoints, planned Redis admission, Gnani speech, ADK/OpenAI reasoning, GitHub project analysis and separate report workers. Live audio stays in bounded memory queues and is not recorded.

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

This scalable architecture roadmap targets 10,000 concurrent interview users. That capacity remains unverified; shared admission, worker separation, database and provider capacity, and load testing are required before claiming it.

## Current application components

```mermaid
flowchart LR
  Browser[Next.js and Web Audio] --> API[FastAPI HTTP and WebSocket gateway]
  API --> PG[(PostgreSQL)]
  API --> Redis[(Redis request limits)]
  API --> ADK[Google ADK interview agent]
  ADK --> OpenAI[OpenAI reasoning]
  API <--> Gnani[Gnani STT and TTS]
  Worker[Database job worker] --> PG
  Worker --> OpenAI
  API --> GitHub[GitHub read-only analysis]
  API --> Metrics[Internal metrics and structured logs]
```

The gateway, interview orchestration and job worker share one modular application. PostgreSQL owns durable state. Redis provides shared HTTP request limiting. Confirmed answer commits include the session ownership check; audio frames are transient and cause no database writes. Deployment draining closes connections, while checkpoint recovery permits another process to continue after the lease expires.

```mermaid
erDiagram
  ORGANISATION ||--o{ LOGIN_SESSION : authorises
  ORGANISATION ||--o{ INTERVIEW : owns
  INTERVIEW ||--|| INVITATION : invites
  INTERVIEW ||--o| CREATION_KEY : deduplicates
  INTERVIEW ||--o| CANDIDATE_PROFILE : prepares
  INTERVIEW ||--o| PROJECT_CONTEXT : grounds
  INTERVIEW ||--o| CONSENT_SESSION : consents
  INTERVIEW ||--o| RUNTIME : checkpoints
  INTERVIEW ||--o{ TURN : records
  INTERVIEW ||--o| REPORT : evaluates
```

The legacy column name `interviews.recruiter_id` holds the organisation identifier for authenticated recruiter sessions. A verified Google recruiter receives a private organisation keyed by its Google subject, with its name persisted on first sign-in. The subject identifies the same account across email changes, following [Google's OpenID Connect identity guidance](https://developers.google.com/identity/openid-connect/openid-connect). Email domains do not grant shared access. Optional server-configured memberships explicitly assign a shared company instead.

## Scaling roadmap

Implemented foundations include a configurable single-process admission cap, bounded database pooling, database operations off the audio event loop, durable text checkpoints, a renewable interview lease, connection-scoped audio receipts, bounded transport queues, persistent evaluation jobs, provider request timeouts and background retries. Audio recordings and object storage are removed. The repository configuration is now set to ten sessions, but the live instance remains at three until its backend is restarted. Load and provider capacity at ten remain unverified.

Before increasing concurrency, measure event-loop lag, database pool wait, provider quotas, queue depth, memory and audio bandwidth. Before adding API replicas, split job execution from connection handling, add durable report job claims and implement shared voice admission. Redis currently supports shared HTTP request limits only. PostgreSQL remains authoritative for confirmed text and session ownership.
The current implementation has no verified 10,000-session capacity. Live provider latency and cost need account-level measurements. The internal histogram endpoint reports real observations from the current process, with bounded in-memory samples. It is not a long-term metrics backend.
