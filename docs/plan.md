# Watchlist app: plan (as of Tue 15 Dec 2026)
Hours are estimates, not measurements.

## Goal and deadline
A TV/movie watchlist web app, live on the internet, to talk through in interviews. The project freezes Fri 5 Feb 2027; whatever is live then is the portfolio piece. Job applications restart Mon 8 Feb 2027. Christmas break Thu 24 Dec to Fri 1 Jan. Admin block Mon 1 to Thu 4 Feb.
Priority rule: interview practice (LeetCode, system design, mocks) comes first and is never cut. If time runs short, cut project scope, never dates.
Scope for now: MVP (Steps 1 to 4) plus Step 9-lite plus backups. Everything after that is stretch.

## Stack
- Web: Next.js on Vercel, with MUI and TanStack Query.
- API: NestJS on Render.
- Database: Postgres on Supabase (project #2, free plan) with Drizzle ORM.
- Sign-in: Supabase Auth with Google sign-in; the API verifies the login JWT.
- Movie data: TMDB API.
- Repo: npm workspaces with apps/api and apps/web; CI in GitHub Actions.

## User paths (name these in every question or test)
- Path A: Search for a title (Find page).
- Path B: View my watchlist (My list page).
- Path C: Add a title to, or remove a title from, my watchlist. Remove is on the My list page only.

## Capacity
About 27 project days from 16 Dec to 5 Feb at about 23 project hours a week is about 124 hours. MVP about 93h + Step 9-lite about 13h + backups about 5h = about 111h, leaving about 13h of buffer. The buffer is thin. If behind: move the in-memory cache back into Step 9-lite, then shrink the integration test, then drop the axe check. Keep Docker and security.

## Steps 1 to 4 (the MVP)
| Step | What is in it | Hours |
|---|---|---|
| 1. Live skeleton | Docker Compose with Postgres (1.5), Drizzle and DB connection (3), /health/ready checks the DB (503 if down) with tests; /health stays liveness (2), Supabase project and env setup (1), deploy API to Render (3), deploy web to Vercel (1.5), /api rewrite and cookie check (1.5), CI green and README skeleton (1). Added: Dockerfile for the API, built in CI and run in Compose (4), request-ID logging (2), uptime ping (1) | 21.5 |
| 2. Google sign-in | Google sign-in setup (2), web sign-in and sign-out UI (4), API guard that verifies the login (4), users table and first migration (4), cookie or token handling tested through the rewrite (3), tests (3). Added: security basics (secure headers, secrets only in environment variables, dependency audit in CI; includes upgrading ESLint 9, deprecated, to 10, parked 30 Dec) (1.5) | 21.5 |
| 3. Find titles | TMDB client with timeouts, typed errors and 429 handling (5), search endpoint with validation and OpenAPI (4), generated typed API client (3), Find page (6), TMDB credit and About page (1), tests (3). Added: in-memory TTL cache (2), component test setup (1.5), component tests for search form and results (1), no leaked error details and input hardening (1.5) | 28 |
| 4. Save and My list | Tables and migration (2), add endpoint, idempotent (2), remove endpoint (1.5), list endpoint (2), My list page with Remove (3), "In your list" marker on Find (2), tests (1.5). Added: component tests for My list and Remove (1.5), integration test against real Postgres (2), Playwright smoke test (3), axe accessibility check (1.5) | 22 |
| | Total | 93 |

## Later steps (stretch beyond the MVP; dates are being re-planned)
- Step 5: My list upgrades (status, filter, sort). Original budget 16h.
- Step 6: Find filters and sorting. Original budget 18h.
- Step 7: Details page.
- Step 8: Pick for me. Steps 1 to 8 together are v1.
- Step 9: Caching, rate limiting and nightly refresh. Original budget 20h. REPLACED by Step 9-lite below.
- Step 10: Logging, error tracking, uptime alert and backups. Original budget 15h. Request-ID logging and the uptime ping moved into Step 1; backups are planned separately below.
- Step 11: Security review. Original budget 10h.
- Step 12: Stats.
- Step 13: Polish.

## Step 9-lite (about 13h)
TMDB TTL cache with stale fallback, coalescing of identical in-flight requests (a map of in-flight Promises), a token-bucket cap on outgoing TMDB calls, and per-user throttling (NestJS throttler) as a stretch. The nightly refresh job is deferred: saved TMDB data won't reach TMDB's 6-month cache limit until about June.

## Cache TTLs (judgement calls, to be tuned)
- Server memory: TMDB search results fresh 1h, kept 24h. Title details fresh 24h, kept 7d. Reference lists fresh 7d, kept 30d. "No results" cached 60s. Errors are not cached. Cap about 1,000 entries with LRU eviction.
- Postgres snapshots of saved titles: refresh monthly, purge at about 5 months.
- TanStack Query: search staleTime 5 min; details 10 min; My list staleTime 0 with invalidation after add or remove.
- Cache only TMDB data on the server; add the per-user "In your list" marker afterwards. User-specific responses use Cache-Control: private, no-cache.

## Backups (about 5h)
Supabase Free has no automatic backups. Build a scheduled pg_dump to private storage, plus one practice restore. Never store dumps as GitHub artifacts on the public repo.

## Failure handling to state in interviews
Timeouts; retries only for brief glitches (worst-case wait = timeout x attempts) with backoff and jitter; circuit breaker; honour 429 Retry-After; stale-on-error; return 503, not 500, when a dependency is unavailable; Postgres statement_timeout, lock_timeout and a connection-pool acquisition timeout. Recovery layers: automatic protection, detection (one alert), and a person's action.

## Routing and cookie check
The browser calls /api/* on Vercel, which forwards to the API (Next.js rewrite). The login cookie passing through the rewrite is untested. After the first deploy: add a temporary DebugController with cookie-set and cookie-read endpoints, set no Domain on the cookie, test on the deployed Vercel site using DevTools Network and Application tabs, then delete the endpoints.

## Open items to settle during the build
- Confirm Supabase Auth + Google sign-in at the start of Step 2 (working assumption since 18 Nov).
- Cookie or token handling for sign-in through the rewrite.
- How Render deploys the API: native Node build or Docker.
- Playwright sign-in approach, decided at the start of Step 4: a test-only login or a saved session; may cost 1 to 2 extra hours.

## Cut order if behind
Polish, Stats, Pick filters, Details extras, observability extras (never backups), security extras. AWS and Terraform scenario is off (gate Thu 14 Jan); GraphQL, AWS and Terraform are not covered by design.

## TMDB rules
Cache TMDB data at most 6 months; show the TMDB logo (less prominent than the app name) and the required notice; non-commercial only (no ads or fees); no AI features using TMDB data; load posters from TMDB's servers and don't store images; no excessive bandwidth.
