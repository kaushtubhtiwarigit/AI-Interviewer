# Deployment status — 20 December 2026

## Frontend

- Live URL: https://aiinterview.brogotyou.com
- Hostinger account: `u733619494`, existing subdomain website.
- Node.js 22, Next.js, npm build, `.next` output.
- Successful deployment: `01a293c6-d742-7e97-bea3-89797bd66850`.
- Build environment: `NEXT_PUBLIC_API_URL=https://api.aiinterview.brogotyou.com`.
- Hostinger blocks Turbopack loader subprocess loopback sockets. `experimental.turbopackPluginRuntimeStrategy: "workerThreads"` fixes the build in `frontend/next.config.ts`.
- Public HTTPS checks passed for `/`, `/auth`, `/candidate/dashboard` and `/recruiter/dashboard`. Published auth JavaScript contains the production API URL.

## Neon Postgres

- CLI: `neon` 9.22.2; authenticated and installed Neon agent skills.
- Linked project: `purple-moon-26834539`, organisation `org-broad-lab-64765620`, branch `production` (`br-broad-field-bn1so4kz`). The existing project is in `aws-us-east-2` (Ohio).
- `neon deploy` applied the Postgres-only `neon.ts` config and pulled both connection strings into the existing root `.env`, preserving all prior app/provider settings.
- The FastAPI service uses the pooled `DATABASE_URL` through SQLAlchemy and psycopg 3. Alembic uses direct `DATABASE_URL_UNPOOLED`. The latter falls back to `DATABASE_URL` when unset.
- Production migrations reached `8b94e012ac31`. The database-aware API check confirms readiness and `audio_recording: false`.
- The short-lived `deployment-validation-20261220` child branch was deleted after use.
- A full invitation, consent, voice, reconnect, report and decision workflow passed on that disposable Neon branch. One interview and one final decision were read back from Postgres; the schema has no `audio_segments` table. Results are in `output/deployment/neon-validation.json`.
- Production HTTPS checks passed for `/ready`, `/auth/config`, exact credentialed frontend CORS, the disabled development-login endpoint, a real API-created/read Neon OAuth state row, and anonymous WebSocket rejection (4401). Results are in `output/deployment/neon-public-verification.json`.

## Backend infrastructure

- AWS region: `ap-south-2` (Hyderabad).
- CloudFormation stack: `elevatebox-backend`, creation complete.
- EC2 instance: `i-088c484b013c4e838`, `t3.small`.
- Elastic IP: `16.112.107.168`.
- API hostname: `api.aiinterview.brogotyou.com`; Hostinger DNS A record added and resolution verified.
- Source directory: `/opt/elevatebox`.
- SSH: `ubuntu@16.112.107.168`, private key stored locally at `C:/Users/ujjwa/.ssh/elevatebox-production.pem`.
- SSH firewall currently permits `117.233.168.107/32`; update it when the operator's public IP changes.
- Cloud-init and Docker Compose installation verified.
- Backend image `elevatebox-backend:local` built successfully (`fe5731fe6c5f`). An isolated application import with development providers and a disposable SQLite database passed. This check did not start a public development service.
- Production Compose configuration validation passed. The production migration, FastAPI backend and Caddy containers are running; FastAPI reports healthy.
- The application and local production environment are configured for ten concurrent interviews. The running EC2 process still has the previous limit of three because the backend restart has not completed. SSH timed out; the instance firewall currently allows SSH from the operator address recorded below only.
- Backend credentials are in ignored `deploy/aws/.env` locally and `/opt/elevatebox/deploy/aws/.env` on EC2 (mode 600). They are excluded from source archives.

The first stack, `elevatebox-production`, failed because EC2 rejects apostrophes in security group descriptions. The template is corrected; the failed stack rolled back and was deleted. Cleanup was verified as `DELETE_COMPLETE`.

## Remaining activation

1. Complete a Google browser sign-in and verify the authenticated callback/session. The authorized callback is present in Google Cloud; the live app now redirects to Google's sign-in page with the exact production URI and no mismatch.
2. Configure Resend and a verified sender for actual invitation delivery; those credentials were not present locally.

Public API/database operation and the tested development workflow are complete. Full Google browser sign-in and invitation email delivery remain unverified.
