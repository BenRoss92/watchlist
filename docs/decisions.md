# Decision log
Format: Decision / Why / Rejected / Cost or risk.

## D1 (15 Dec 2026) Browser calls /api/* on Vercel, which forwards to the API (Next.js rewrite)
Why: no CORS setup, one origin for cookies, per-user throttling in Step 9 is keyed on the user rather than the IP, and it is a small version of a path-routing gateway.
Rejected: direct browser calls to the API with CORS (my earlier choice on 27 Nov).
Risk: the login cookie passing through the rewrite is untested; check it after the first deploy.

## D2 (15 Dec 2026) Remove a title on the My list page only (Path C)
Why: smaller UI and fewer tests.
Rejected: also removing from Find results. Revisit after the MVP.

## D3 (15 Dec 2026) Step 9-lite instead of the full Step 9
Contents: TMDB TTL cache, stale fallback, coalescing, token-bucket cap on outgoing calls; per-user throttling as a stretch.
Why: time. The nightly refresh is deferred because saved data won't reach TMDB's 6-month cache limit until about June.

## D4 (15 Dec 2026) Own scheduled pg_dump backups on Supabase free
Why: Supabase Free has no automatic backups (official FAQ). Pro costs $25/month; point-in-time recovery is a $100/month add-on.
Rejected: Neon free (6-hour restore window, would need separate auth); storing dumps as GitHub artifacts on a public repo.
Includes one practice restore.

## D5 (15 Dec 2026) 22.5 hours of additions to the MVP
Request-ID logging 2, uptime ping 1, integration test 2, Playwright smoke 3, axe check 1.5, component tests 4, API Dockerfile 4, security basics 3, in-memory TTL cache 2.
Why: cover the most common job-description asks. MVP total about 93 hours.

## D6 (Nov 2026) Stack
Next.js on Vercel with MUI and TanStack Query; NestJS on Render; Postgres on Supabase (free plan) with Drizzle; TMDB for movie data.
Why: familiar, free, and covers the most common required gaps in job descriptions.

## D7 (18 Nov 2026, status: working assumption, confirm at the start of Step 2) Auth
Supabase Auth with Google sign-in; the NestJS API verifies the login JWT with a guard I write myself, using the jose library against Supabase's JWKS endpoint (asymmetric signing keys). Do not verify with the legacy shared secret.
Why: it is the pattern interviewers ask about (a separate API verifying a token from a login provider); familiar vendor; free; least time.
Rejected: Better Auth or Auth.js (session lives in Next.js, awkward for a separate API), Clerk or Auth0 (faster but less to explain, extra vendor).

## D8 (18 Nov 2026) No staging environment
Why: Supabase Free allows 2 active projects and the habit tracker uses one; a permanent staging copy costs about 6 hours. Instead: local full stack, CI tests, safe additive migrations, rollback by redeploy, no Vercel preview deployments. CI uses a test-only login because Google sign-in can't be automated.

## D9 (18 Nov 2026) Follow TMDB's terms
Cache at most 6 months; show logo and notice; non-commercial; no AI features using TMDB data; do not store images.

## D10 (19 Nov 2026) Interview practice first, project scope flexes
11 practice hours a week (LeetCode 5, system design 4, mocks and review 2) are never cut; project scope is cut instead, dates never move. AWS and Terraform scenario is off (gate Thu 14 Jan).

## D11 (16 Dec 2026) Local Postgres compose file is docker-compose.yml at the repo root
Why: the most familiar name in tutorials, codebases and interviews; at the root, Compose uses the root .env and the project name "watchlist".
Rejected: compose.yaml (Docker's current preferred name; both work); putting the file in apps/.
Risk: none; it is an older but supported name.

## D12 (16 Dec 2026) Publish local Postgres on 127.0.0.1:5432 only
Why: other devices on the same Wi-Fi cannot reach a database protected only by a dev password.
Rejected: publishing on all network interfaces (Docker's default).
Risk: nothing outside the Mac can connect (intended). Port 5432 would clash with a Postgres installed directly on the Mac.

## D13 (16 Dec 2026) Use the postgres:17 image to match Supabase's Postgres major version
Why: local and production behave alike; patch fixes arrive automatically without a surprise jump to a new major version.
Rejected: pinned 17.x (bump by hand for security fixes); 17-alpine (sorts text slightly differently from Supabase); latest or 19 (latest will move to a new major that cannot open the existing volume; both are newer than Supabase).
Risk: Supabase's docs said managed projects run 17, but that page may be out of date. Action: once the Supabase project exists, run `show server_version;` there and match the major version here. A change means recreating the local volume (docker compose down -v).

## D14 (16 Dec 2026) Require the Postgres password; default the user and database name
Why: the password has no safe default, so `:?` stops with a clear message. The user (postgres) and database (watchlist_postgres) have harmless defaults (`:-`), which keeps the healthcheck working if .env leaves them out.
Rejected: making all three required; no checks at all (blank values passed through silently).
Risk: the image reads these values only when it first sets up an empty volume; changing them later needs down -v, which deletes local data.

## D15 (16 Dec 2026) Store local database data in a named volume, not a bind mount
Why: Docker manages it, it is fast on a Mac, there are no file-permission problems, and data files cannot be committed by accident.
Rejected: a bind mount to a repo folder.
Risk: the data is not visible in Finder; docker compose down -v deletes it.

## D16 (16 Dec 2026) Postgres healthcheck uses pg_isready through CMD-SHELL with the container's own variables ($$)
Why: the check uses exactly the values the container received, defaults included. Timings: interval 10s, timeout 5s, retries 5, start_period 30s (time for the database's first start-up).
Rejected: CMD with a single string (would always fail); filling the values in from .env with $ (could differ from what the container got).
Risk: none known. Needed later so the API can wait for the database to be healthy.

## D17 (17 Dec 2026) Use the pg (node-postgres) driver under Drizzle
Why: mature, an explicit connection pool, and the driver in Drizzle's main Postgres examples.
Rejected: postgres.js.
Risk: none known for Supabase's direct and session connections; check the settings when the Supabase pooler is configured.

## D18 (17 Dec 2026) Wire Drizzle into Nest with the first-party @nestjs/drizzle
Why: less custom code; it creates the pool from DATABASE_URL and closes it when the app shuts down.
Rejected: a hand-written database provider module.
Risk: the package is version 0.0.2, so its API may change.

## D19 (17 Dec 2026) Load API configuration with @nestjs/config from apps/api/.env
Why: first-party, gives getOrThrow, and later steps need it for TMDB and Supabase settings. One .env per app matches Render's per-service environment variables.
Rejected: Node's --env-file flag; sharing the root .env with Compose.
Risk: the local Postgres password is duplicated in the root .env and apps/api/.env; keep them in step.

## D20 (17 Dec 2026) DATABASE_URL is required at startup; CI gets a fake value
Why: fail fast with a clear message. The pg pool is lazy, so CI never connects with the fake value.
Rejected: failing only at the first query.
Risk: none; the fake value is not a secret.

## D21 (17 Dec 2026) Prove the DB connection with `npm run db:check`, not a query at startup
Why: a startup query would break CI's e2e tests, which have no Postgres. The /health database check is the next task.
Rejected: a startup query; a temporary endpoint.
Risk: none.

## D22 (17 Dec 2026) Separate liveness (/health) from readiness (/health/ready)
Why: a database outage should not make the platform restart a healthy API. /health stays a process-only check; /health/ready runs `select 1` and returns 503 when the database is unreachable.
Rejected: one /health that checks the database (the original plan); one endpoint that always returns 200 with a status field.
Risk: which path Render should use for its health check still needs Render's docs; check at the start of the task.

## D23 (18 Dec 2026) Hand-written readiness check
Why: it is one small check, needs no new dependency, and is easy to explain.
Rejected: @nestjs/terminus.
Risk: any further checks must be written by hand; reconsider if there are several.

## D24 (18 Dec 2026) No timeout on /health/ready for now
Why: timeouts on the pool and in Postgres fix the cause, and are already planned.
Rejected: a 2-second Promise.race, which stops the waiting but leaves the query running and holding its connection.
Risk: if the database hangs, the request hangs instead of returning 503.

## D25 (18 Dec 2026) Use /health as Render's health-check path
Why: Render restarts an instance after 60 seconds of failed checks, so /health/ready would restart a healthy API during a database outage (https://render.com/docs/health-checks). This settles the open question in D22.
Rejected: /health/ready, even though Render's docs recommend a simple database query.
Risk: a deploy with a wrong DATABASE_URL could go live, so check /health/ready after each deploy.
