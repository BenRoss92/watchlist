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
