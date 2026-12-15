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
