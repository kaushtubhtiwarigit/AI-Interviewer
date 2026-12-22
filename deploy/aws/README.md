# Hostinger frontend and AWS backend

This deployment implements one EC2 instance running Caddy, FastAPI and the application's background jobs, with external PostgreSQL. Interview audio is processed in memory and never saved to a database, file or object bucket. Confirmed text answers, reports and interview checkpoints are retained. Redis is optional and off by default.

## Provision the server

Upload [ec2.yaml](ec2.yaml) to the AWS CloudFormation console in your chosen region. Select an existing VPC and a public subnet in that VPC with an internet-gateway route. Supply an existing EC2 key pair and your public IPv4 address with `/32` for SSH access. The default is `t3.small` with an encrypted 20 GB gp3 disk. CPU credits use Standard mode to avoid Unlimited surplus charges; sustained CPU capacity and memory still need measurement.

The template creates EC2, its firewall and an Elastic IP. It does not create a database, S3 bucket, NAT gateway, load balancer or IAM role. The server bootstrap installs Docker and Compose. Stack creation does not guarantee that cloud-init finished: after connecting, run `sudo cloud-init status --wait`, then `docker compose version`.

Run `python deploy/package.py` locally to create source-only upload archives under `output/deployment`. The backend tarball contains the `backend` and `deploy/aws` directories, without local secrets, database files, virtual environments or frontend dependencies. Extract it in `/opt/elevatebox`, or clone your own repository there. The frontend zip has `package.json` at its root for Hostinger upload.

Configure a Neon PostgreSQL database in a nearby region and copy its pooled connection URL with `sslmode=require`. The installed driver accepts both `postgresql://` and `postgresql+psycopg://` URL forms. Database allowances and backup retention are separate from your AWS credits.

## Configure DNS and credentials

Keep the main website on Hostinger. In the authoritative DNS zone, point the `api` A record to the CloudFormation `BackendPublicIp` output. Use one canonical frontend origin, for example `https://example.com`, and redirect `www` to it. The browser contacts the backend directly; microphone traffic does not pass through Hostinger hosting.

On the EC2 instance:

```sh
cd /opt/elevatebox/deploy/aws
cp .env.example .env
chmod 600 .env
```

Edit `.env` on the server. Set `API_DOMAIN`, `ACME_EMAIL`, `FRONTEND_URL`, `BACKEND_URL`, the PostgreSQL URL and the existing provider credentials. Register the exact `GOOGLE_REDIRECT_URI` with your Google OAuth web client. OpenAI, Gnani and Google secrets belong only in this backend file. Set `METRICS_TOKEN` if the protected metrics endpoint will be used. Configure Resend and its verified sender to deliver invitation emails.

`FRONTEND_URL` and `BACKEND_URL` must be HTTPS origins with no path. The OAuth callback must equal `BACKEND_URL` plus `/auth/callback`. Production disables development providers and sign-in. Both frontend and API should use HTTPS subdomains of the same registrable domain for the existing SameSite=Lax cookie flow. Credentialed CORS and WebSocket origin checks use the exact `FRONTEND_URL`.

## Migrate and start

For a fresh PostgreSQL database:

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

The migration service completes before the API starts. Caddy starts after the API's readiness check succeeds, obtains the API domain's certificate, and proxies HTTP and WebSocket upgrades. Only ports 80 and 443 are published by Compose; the API's port 8000 and optional Redis remain on the Docker network. Certificates persist in Caddy volumes.

**Existing databases:** migration `8b94e012ac31` permanently drops the legacy `audio_segments` table and renames the turn timestamp to `elapsed_seconds`. Confirmed transcript answers and reports remain. No application code exports audio afterward. Previously exported external objects, if any, are outside this migration and need their own retention/removal decision. Databases created by development `create_all` must first be checked against their matching Alembic revision before stamping; do not stamp a revision onto an unknown schema. A fresh Neon database is the simplest deployment path.

The voice admission cap is `MAX_ACTIVE_INTERVIEWS=10`. Run **one Uvicorn process and one backend replica** with this configuration. Additional candidates receive WebSocket close code 4429 and retry after ten seconds. Local admission is not a global multi-instance limit. The optional Redis integration currently shares HTTP request limiting only; it does not yet implement global voice admission. Ten is an admission setting, not a measured capacity guarantee; provider quotas and performance at this concurrency remain unverified.

Check the deployed service:

```sh
curl --fail https://api.example.com/ready
curl --fail https://api.example.com/auth/config
docker compose logs --tail=100 backend
```

Readiness checks PostgreSQL and Redis when configured, and reports `audio_recording: false`. Readiness does not invoke billable providers or establish their quotas. A Docker health check reports unhealthy status; it does not automatically repair an unavailable database.

## Deploy the frontend to Hostinger

Create a Node.js website on your Hostinger plan and use the `frontend` directory as its application root. Set `NEXT_PUBLIC_API_URL=https://api.example.com` **before** the build, using [frontend/.env.production.example](../../frontend/.env.production.example) as the public configuration reference. Use `npm ci`, `npm run build` and `npm start`. Next.js embeds public environment values during its build, so changing the API URL requires rebuilding.

This app uses dynamic interview routes and is not a static export. It needs Hostinger's Node.js hosting support. The frontend never receives database, OpenAI, Gnani or Google client secrets. No reverse proxy through Hostinger is needed for the voice channel.

## Optional Redis

Leave `REDIS_URL` empty to use local HTTP rate limiting. To enable the included private Redis container, set `REDIS_URL=redis://redis:6379/0` and run:

```sh
docker compose --profile redis up -d --build
```

Redis holds short-lived HTTP request counters only. It uses a bounded memory budget and no disk persistence. If configured Redis is unavailable, request limiting fails closed with HTTP 503. The ten-interview admission cap remains process-local.

## Update and recover

Stop the backend before applying schema changes, then rebuild:

```sh
docker compose stop backend
docker compose up -d --build --force-recreate migrate backend
```

The API persists confirmed answers immediately and renews text checkpoints about every two seconds with a 15-second owner lease. After a connection loss, a new socket starts a fresh audio sequence; buffered microphone packets are discarded. The candidate may need to repeat an unfinished answer. Browser reconnects recover the last confirmed question and text progress. Updates should be scheduled outside active interviews.

Keep the service warm during a demonstration. Stopping EC2 reduces compute usage, while disk and retained Elastic IP charges can continue. AWS credits have 92 days remaining in the current plan; monitor actual consumption and export durable data before the plan expires. Credit balances do not pay direct Gnani or OpenAI bills.

## Growth

This is the implemented single-server starting point. Before adding replicas, extract report/email jobs into a separately managed worker with durable job claims, implement shared voice admission, and add an AWS Application Load Balancer with connection draining and shared recovery state. Keep PostgreSQL authoritative for confirmed turns and use Redis for transient coordination. Increasing server count does not increase provider quotas. No 10,000-concurrent-session capacity is claimed.
