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

## D26 (21 Dec 2026) Don't connect the Supabase GitHub integration
Why: it applies Supabase CLI migrations from a `supabase/` folder on every push, and exists mainly for preview branches. We use Drizzle migrations, and D8 rules out preview environments.
Rejected: connecting the `watchlist` repo when creating the project.
Risk: none now. Database changes reach Supabase only when we apply Drizzle migrations ourselves (to be planned in Step 2).

## D27 (21 Dec 2026) Supabase Data API off; automatic grants off; RLS on for new tables
Why: NestJS is the only client of the database (D1), so the Data API would be an unused second route into the tables, reachable with the public anon key. RLS is a second layer of protection and doesn't affect our API, because the `postgres` role bypasses it.
Rejected: Supabase's defaults (Data API on, with automatic grants).
Risk: if a future feature uses the Supabase client in the browser (for example Realtime), we'd have to turn the Data API back on and write RLS policies.

## D28 (21 Dec 2026) Connect through Supabase's shared session pooler (port 5432)
Why: the API is long-lived, which suits a direct-style connection, but the direct connection is IPv6-only on the free plan (IPv4 is a paid add-on), and we can't rely on IPv6 from Render or from home. Session mode keeps per-connection settings such as `SET statement_timeout` (https://supabase.com/docs/guides/database/connecting-to-postgres).
Rejected: direct connection (IPv6-only on Free); transaction pooler (built for serverless, and loses per-connection settings).
Risk: a small extra hop of latency on each query. Render's IPv6 support is still to be confirmed in the deploy task.

## D29 (21 Dec 2026) Supabase region: West EU (Ireland), eu-west-1
Why: London wasn't offered at project creation; Supabase set Europe to Ireland, the nearest region to London.
Rejected: none available.
Risk: slightly more latency than London would have. Render's API should be in a region close to Ireland (check in the deploy task). The region can't be changed without recreating the project.

## D30 (21 Dec 2026) Enforce SSL on incoming connections in Supabase
Why: `pg` doesn't use SSL at all when the URL has no `sslmode`, so a URL pasted without it would quietly connect unencrypted. Enforcement makes that mistake fail loudly (503 from /health/ready) instead. Tested: a connection without `sslmode` through the pooler was refused (`ESSLREQUIRED`).
Rejected: leaving it off (Supabase's default).
Risk: any tool that can't use SSL can't connect.

## D31 (21 Dec 2026) SSL via the connection string: `sslmode=verify-full` with Supabase's CA certificate committed
Why: in the installed `pg` (8.23.1), `require`, `prefer` and `verify-ca` all act as `verify-full`. Without Supabase's CA certificate, the connection fails with `SELF_SIGNED_CERT_IN_CHAIN`. Adding `sslrootcert=certs/supabase-ca.crt` encrypts the connection and checks the server's identity, with no code change. The local Docker URL has no `sslmode`, so it still connects without SSL. The certificate is public (Supabase Root 2021 CA, from the dashboard).
Rejected: `sslmode=no-verify` (encrypted but doesn't check the server, so a fake server could stand in for Supabase); setting `ssl` in `app.module.ts` from an environment variable (edits `src` and adds code).
Risk: the `sslrootcert` path is relative to the folder the API runs in (`apps/api`), so check it on Render. The certificate expires in April 2031, or earlier if Supabase rotates it. `pg` 9 will change how `sslmode` behaves, so recheck when upgrading.

## D32 (21 Dec 2026) D13 confirmed: Supabase runs Postgres 17
Why: `show server_version` on the Supabase project returned 17.12, so `postgres:17` in `docker-compose.yml` matches and no change is needed. This closes the action in D13.
Rejected: n/a.
Risk: Supabase may upgrade the major version later. Recheck if Supabase announces one.

## D33 (21 Dec 2026) D17 checked: no `pg` setting changes for the session pooler
Why: session mode gives each client connection one server connection for its whole life, so `pg` behaves as it would on a direct connection. Prepared statements and `SET` only cause problems in transaction mode. The server allows 60 connections and our pool uses at most 10. This closes the risk noted in D17.
Rejected: switching to the transaction pooler and adjusting the settings for it.
Risk: if we ever switch to the transaction pooler, recheck prepared statements and `SET`.

## D34 (29 Dec 2026) Deploy the API to Render as a native Node service; Docker later in Step 1
Why: the quickest way to a first working deploy, with fewer moving parts while the real unknowns (the `sslrootcert` path and IPv4 to Supabase) were tested. Docker comes in Step 1's Dockerfile task, after CI, so local, CI and production run the same image.
Rejected: Docker for the first deploy.
Risk: the build environment is Render's, not ours (system packages, exact Node patch). Fixed by the Dockerfile task.

## D35 (29 Dec 2026) Render region: Frankfurt
Why: the nearest Render region to Supabase in Ireland (D29); measured about 25 ms per database round trip (`/health/ready` minus `/health`). Also near UK users.
Rejected: Oregon, Ohio, Virginia, Singapore (Render has no London or Ireland region).
Risk: the region can't be changed without creating a new service.

## D36 (29 Dec 2026) Render commands run from the repo root with `-w apps/api`
Build: `npm ci --include=dev -w apps/api && npm run build -w apps/api`. Start: `npm run start:prod -w apps/api`. Root directory blank. Build filters: `apps/api/**`, `package.json`, `package-lock.json`, `.nvmrc`.
Why: the only lockfile is at the root. `-w apps/api` installs only the API (240 MB instead of 680 MB with `apps/web`). `--include=dev` because `nest build` needs `@nestjs/cli` and `typescript`, whatever `NODE_ENV` is. The start script runs in `apps/api`, so `dist/main` and the relative `sslrootcert` path resolve. The filters skip web-only changes but still catch lockfile-only updates such as `npm audit fix`.
Rejected: root directory `apps/api` (Option B); installing all workspaces.
Risk: a web-only change to the root `package.json` or lockfile still redeploys the API (harmless, zero-downtime).

## D37 (29 Dec 2026) Render takes the Node version from `.nvmrc`
Why: one place for the version, shared with local (nvm) and CI (`setup-node`). Confirmed in the build log: "Using Node.js version 24.24.0 via .nvmrc". Without it, a new Render service gets Node 26.
Rejected: a `NODE_VERSION` environment variable in Render (a second place to keep in step).
Risk: deleting `.nvmrc` would silently move production to Render's default Node version. Render picks the newest 24.x, so production can be a patch ahead of local.

## D38 (29 Dec 2026) First deploy confirms D25, D28 and D31 on Render
Why: `/health` and `/health/ready` both return 200 on Render. The relative `sslrootcert=certs/supabase-ca.crt` path works (otherwise `verify-full` would fail and `/health/ready` would return 503). Both Supabase eu-west-1 poolers have only IPv4 addresses in DNS (no AAAA records), so Render reaches Supabase over IPv4. This closes the Render parts of the risks in D28, D29 and D31. `/health` is Render's health-check path as set in D25.
Rejected: testing Render's outbound IPv6 with the direct connection (not needed while we use the pooler).
Risk: Render's outbound IPv6 support is still unknown; it matters only if we switch to the direct connection.

## D39 (29 Dec 2026) Protect `main` with a ruleset; rebase or squash merge only; delete branches automatically
Ruleset `protect-main` on the default branch: no bypass list; deletions and force pushes blocked; linear history required; a pull request required (0 approvals, because GitHub doesn't let me approve my own PR); the `ci` check must pass. Merge commits are turned off. Head branches are deleted automatically after merging.
Why: GitHub enforces that every change reaches `main` through a PR with green CI, which I can show an interviewer, rather than relying on habit. Rebase merge keeps my small commits on `main`; squash merge is allowed for PRs whose commits I'd rather combine into one. Both give a linear history.
Rejected: merge commits (a noisier, branching history); rebase only (no way to tidy a messy PR into one commit); no protection.
Risk: I can't push a hotfix straight to `main`; even an urgent fix needs a PR and about a minute for CI. Mixing rebase and squash means some PRs show as several commits on `main` and others as one commit ending in "(#N)". "Require branches to be up to date" is off, so CI doesn't re-run on the rebased result before it lands on `main`.

## D40 (30 Dec 2026) Vercel Hobby (free) plan for the web app
Why: Hobby includes Git deploys from `main` and a preview deployment per pull request, which is everything this project needs. It is for personal, non-commercial use, which fits a portfolio project and TMDB's non-commercial rule (D9).
Rejected: Pro (paid; nothing we need is Pro-only).
Risk: the app must stay non-commercial, and Hobby has usage limits.

## D41 (30 Dec 2026) Allow Vercel preview deployments (amends D8)
Every pull request gets a Vercel preview deployment with its own URL. This replaces "no Vercel preview deployments" in D8; the rest of D8 (no staging environment) stands.
Why: previews are free on Hobby, and the web app has no database or secrets yet, so a preview can't touch production data. A change can be checked on a real URL before it is merged.
Rejected: keeping D8 as it was and turning previews off.
Risk: once the /api rewrite exists (task 1.7), previews would call the production API and database. Decide then whether previews get the production API URL.

## D42 (30 Dec 2026) Vercel build settings for npm workspaces
Root directory `apps/web`, with "Include files outside the root directory" on. Install command `npm ci --workspace=web`. Default build command (`next build`) and output directory. Node.js 24.x set in the dashboard. No `vercel.json` and no environment variables.
Why: Vercel runs the commands inside `apps/web`; npm walks up to the root workspace and the only lockfile and installs only the web app (tested on a clean clone: 478 MB, no API packages, and `next build` passes). `npm ci` installs exact lockfile versions, as CI and Render do (D36). Vercel's docs list only the dashboard setting and `engines.node` for the Node version, not `.nvmrc`.
Rejected: Vercel's default `npm install` (can quietly update the lockfile); `engines.node` in `apps/web/package.json` (a code change); a blank root directory.
Risk: the Node version lives in two places, `.nvmrc` and the Vercel dashboard; keep them in step when upgrading Node.

## D43 (30 Dec 2026) Keep Vercel Authentication on preview deployments
Only signed-in members of the Vercel project can open a preview; without a login, a request gets a 302 redirect to Vercel's sign-in page. Production stays public.
Why: it is Vercel's default, costs nothing, and keeps unfinished work private.
Rejected: public previews.
Risk: an interviewer can't open a preview link, so share production instead. Automated tests against a preview would need a bypass token later.
