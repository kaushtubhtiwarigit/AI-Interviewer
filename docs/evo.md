# Evo companion

Evo is a small lime blob character with contextual dialogue, mouse-following eyes, blinking, floating, squash/stretch and click feedback. It lives in the landing illustration and appears as a dismissible guide on authentication and dashboard pages. It is hidden during interview preparation and the voice room so it does not cover interview controls.

## Session and routing

The companion calls the existing cookie-authenticated GET /auth/me. Candidates additionally use GET /interviews. It prefers an unexpired in-progress interview, then the earliest eligible invitation. In-progress sessions open the existing room; new assignments open setup. Candidates with no available assignment open their dashboard. Completed candidates stay in their own dashboard; recruiter reports remain private. Recruiters always open /recruiter/dashboard.

Authentication is rechecked before acting, on focus/page visibility and once per minute. Loading actions are disabled. HTTP 401 becomes the visitor state, while other failures offer retry. A synchronous activation lock and shared in-flight request suppress repeated clicks. No interview-creation endpoint is called.

The existing auth screen accepts a next parameter. Role-scoped, validated sessionStorage values preserve navigation intent across the Google redirect; they never represent authentication. The existing route guard applies the destination after the authenticated role is checked. Invitation redemption takes priority. Return URLs are limited to the existing dashboard and candidate setup/room routes, with backend authorisation unchanged.

## Verification

Frontend lint, the final production build and TypeScript checks passed. Run node output/check-evo-navigation.cjs from the repository root for role and unsafe-return-URL checks.

Browser scripts are output/playwright/check-evo.js and output/playwright/check-evo-edges.js. They passed visitor login, actual development cookie sign-in, candidate/recruiter navigation, assignment priority, expired-session login return, completed-candidate privacy, dismiss/reopen, loading, service failure/retry, duplicate-click suppression, eye tracking and reduced motion. Assignment availability is supplied through browser fixtures; no interviews were created. The mobile viewport and document both measured 390 pixels. Deliberately tested HTTP 401/503 responses appear in the browser network console; the edge suite reported zero uncaught JavaScript errors.

Screenshots are output/playwright/evo-visitor-desktop.png and output/playwright/evo-mobile.png.

## Current local runtime blocker

During Docker packaging, the C: drive reached zero free bytes and Docker's engine began returning HTTP 500. Generated Next.js cache and npm package-download cache were removed to recover roughly 6 GB. Source, installed dependencies, credentials and interview database volumes were not deliberately deleted or reset. Docker Desktop and only its docker-desktop WSL instance were restarted, but its engine still failed to initialise. No virtual data disk repair or volume reset was attempted.

The normal Docker deployment on port 3100 could not be updated. For verification, the final frontend was run on http://localhost:3101 and the existing FastAPI backend on 127.0.0.1:8000 with a separate SQLite database at output/evo-browser-test.db. This preview uses development cookie identities and test providers. It does not show the saved PostgreSQL interviews or establish live Google OAuth correctness.

Stop the temporary preview/API processes before restoring the normal Docker stack, because the API uses port 8000. Docker must recover before the final image can be rebuilt and deployed normally. The normal root .env provider settings were not replaced with test settings.
