# watchlist
TV and Film watchlist

## Using Supabase

Production uses Postgres hosted on Supabase. Local development normally uses the
Postgres in `docker-compose.yml`. To run the API on your machine against
Supabase instead:

1. In the Supabase dashboard, open the project and click **Connect**. Choose
   **Type: URI** and the **Session pooler** connection string, then copy it.
2. In `apps/api/.env` (ignored by git), comment out the local `DATABASE_URL`
   and add the Supabase one. Replace `[YOUR-DATABASE-PASSWORD]`, brackets
   included, with the database password. URL-encode the password if it has
   special characters such as `@ : / #`.
3. Add this to the end of the URL to turn on SSL and check Supabase's
   certificate:
   `?sslmode=verify-full&sslrootcert=certs/supabase-ca.crt`
   (`apps/api/.env.example` shows the full format.)
4. Run `npm run start:dev -w apps/api`, then call
   `curl localhost:4000/health/ready`. Expect `{"status":"ok"}` (HTTP 200).
   HTTP 503 means the database could not be reached; the API log shows why.

Notes:

- Why the session pooler: the direct connection is IPv6-only on Supabase's free
  plan; the shared pooler works over IPv4.
- `apps/api/certs/supabase-ca.crt` is Supabase's public CA certificate (from
  Database Settings > SSL Configuration). It is not a secret. It expires in
  April 2031.
- Never commit a real `DATABASE_URL`: it contains the database password.

## Deploying to Render

The API (`apps/api`) runs on Render as a native Node web service (no Docker yet).
Render builds and deploys it automatically on every push to `main` that touches
the API.

Service settings:

| Setting | Value |
|---|---|
| Service type | Web Service |
| Repo and branch | `BenRoss92/watchlist`, `main` |
| Region | Frankfurt (EU Central), the nearest to Supabase in Ireland. It can't be changed later. |
| Language | Node |
| Root directory | blank (the repo root, where the only `package-lock.json` is) |
| Build command | `npm ci --include=dev -w apps/api && npm run build -w apps/api` |
| Start command | `npm run start:prod -w apps/api` |
| Node version | not set in Render; it reads `.nvmrc` (24) |
| Instance type | Free |
| Health check path | `/health` |
| Auto-deploy | On commit |
| Build filters (included paths) | `apps/api/**`, `package.json`, `package-lock.json`, `.nvmrc` |

Why these commands:

- `-w apps/api` installs and builds only the API, not `apps/web`.
- `--include=dev` installs devDependencies, because `nest build` needs
  `@nestjs/cli` and `typescript` to compile. The running app doesn't use them.
- `npm run ... -w apps/api` runs the script with `apps/api` as the working
  folder. That is where `node dist/main` finds the build, and where the relative
  `sslrootcert=certs/supabase-ca.crt` path resolves.

Environment variables (Render dashboard > Environment):

- `DATABASE_URL`: the Supabase **session pooler** URI with the database
  password, ending in `?sslmode=verify-full&sslrootcert=certs/supabase-ca.crt`
  (see "Using Supabase" above). Set it only in the dashboard, never in a file.
- Don't set `PORT` or `NODE_ENV`: Render sets them (`PORT` is 10000).

Creating the service:

1. In https://dashboard.render.com click **New +** > **Web Service** and
   connect the GitHub repo (give Render access to this repo only).
2. Fill in the settings above. Add `DATABASE_URL` under **Environment
   Variables**.
3. Under **Advanced**, set the health check path, auto-deploy and build
   filters. If a field isn't there, set it after creation in **Settings**.
4. Click **Deploy Web Service**.

After every deploy:

```sh
curl -i https://<service>.onrender.com/health        # expect 200 {"status":"ok"}
curl -i https://<service>.onrender.com/health/ready  # expect 200 {"status":"ok"}
```

Render only checks `/health`, so a deploy with a broken `DATABASE_URL` still goes
live. `/health/ready` returning 503 means the database can't be reached; the
**Logs** tab shows why.

Free plan: the service stops after 15 minutes without requests, and the next
request takes about a minute while it starts again.
