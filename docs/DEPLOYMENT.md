# CrossLib deployment notes

## Database (PostgreSQL)

CrossLib uses **Prisma** with **PostgreSQL**. You can host Postgres anywhere that gives you a connection string:

- **Supabase** (database only), **Neon**, **Railway**, **Render**, **Fly.io**, managed RDS, etc.

### Environment variables

- **`DATABASE_URL`** — App queries at runtime. On Supabase, use the **pooler** string from **Project Settings → Database → Connection string** (role: **Transaction pooler** or **Session pooler** is fine for the app). Port is often **6543**; keep any query params the dashboard shows (e.g. `pgbouncer=true`). Append `?sslmode=require` if your host requires it.
- **`DIRECT_URL`** — Required by `prisma/schema.prisma` (`directUrl`). Must be the **direct Postgres** connection, **not** the pooler host.
  - In the Supabase dashboard, use **Connection string → Direct connection** (URI), or build: host **`db.<project-ref>.supabase.co`**, port **5432**, user/password same as pooler.
  - **Do not** set `DIRECT_URL` to `*.pooler.supabase.com` (or any PgBouncer URL). Migrations can fail or behave badly (prepared statements, advisory locks).
  - **IPv6 note:** If `db.*.supabase.co` fails from your network, use the dashboard **Direct connection** “IPv4 add-on” / Session mode workaround only if Supabase documents it for migrations; the default direct host is the supported path.

Local Docker / single Postgres instance can use the same URL for both variables.

### Applying migrations

Tables and columns are defined in **`prisma/schema.prisma`**; **`prisma/migrations`** contains the history. Nothing is created until you run migrations against the database.

After pointing `.env` at your Supabase project (both URLs above):

```bash
npx prisma migrate deploy
```

Use this for production/staging. For local schema iteration: `npx prisma migrate dev`.

Run deploy from CI or locally with prod env loaded—never commit secrets.

### Supabase checklist

1. Create project → **Project Settings → Database** → **Connection string**.
2. Copy **Transaction pooler** (or Session pooler) URI → **`DATABASE_URL`**.
3. Copy **Direct connection** URI → **`DIRECT_URL`** (verify host is `db.<ref>.supabase.co`, not `pooler.supabase.com`).
4. Set both in `.env` / `.env.local` and in your host (e.g. Vercel **Settings → Environment Variables**).
5. Run `npx prisma migrate deploy` once so `_prisma_migrations` and all tables match this repo.
6. Auth stays in **Auth.js** (not Supabase Auth); Supabase is Postgres only unless you add client-side Supabase features later.

### Vercel / production environment variables

Set these on the deployment (production—and preview/staging if applicable). Values must match the real URLs users open (`AUTH_URL`, `NEXT_PUBLIC_APP_URL` same origin as the site).

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | Yes | Supabase **pooler** connection string for the app. |
| `DIRECT_URL` | Yes | Supabase **direct** `db.*.supabase.co:5432` for Prisma migrate / introspect. |
| `AUTH_SECRET` | Yes | Strong secret; never commit. |
| `AUTH_URL` | Yes | Canonical site URL, no trailing slash (e.g. `https://yourdomain.com`). |
| `NEXT_PUBLIC_APP_URL` | Yes for Epic web OAuth | Same public origin as the app. |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | If using Google sign-in | Redirect URI: `{AUTH_URL}/api/auth/callback/google`. |
| `ENCRYPTION_KEY` | Yes | 64 hex chars (32 bytes) for token encryption at rest. |
| `STEAM_WEB_API_KEY` / `TWITCH_*` / platform OAuth vars | As needed | Match production API registrations. |
| `UPSTASH_REDIS_*` | Optional | Rate limits / cache when configured. |
| `CRON_SECRET` | If using `/api/cron/sync` | Same value as Vercel cron or manual trigger secret. |

After changing env vars, redeploy so the build/runtime picks them up.

## Authentication (Auth.js / NextAuth v5)

Sign-in is implemented in code (`GoogleProvider`). You only need **Google Cloud OAuth credentials** and env vars below—the `/login` page shows **Continue with Google** when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.

### Google OAuth setup (one-time)

1. Open [Google Cloud Console](https://console.cloud.google.com/) → select or create a project.
2. **APIs & Services → OAuth consent screen**: User type **External**, fill app name, user support email, developer contact. Add scopes **openid**, **email**, **profile** (defaults when using Google sign-in).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**.
4. Application type: **Web application**.
5. **Authorized JavaScript origins** (add both if you use local + production):
   - `http://localhost:3000`
   - `https://your-production-domain.com` (no path, no trailing slash)
6. **Authorized redirect URIs** — must match exactly (Auth.js callback):
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://your-production-domain.com/api/auth/callback/google`
7. Copy **Client ID** → `AUTH_GOOGLE_ID`, **Client secret** → `AUTH_GOOGLE_SECRET` in `.env.local` (and Vercel/hosting env).

### Required auth env vars

| Variable | Purpose |
|----------|---------|
| `AUTH_SECRET` | Signing key for sessions. Generate once: `openssl rand -base64 32`, or `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `AUTH_URL` | Exact site origin users open (no trailing slash): `http://localhost:3000` locally, `https://your-domain.com` in production. Must match the host used when clicking **Continue with Google**. |

### Vercel / preview deployments

Set `AUTH_URL` to your **canonical production URL** for the production deployment. For preview URLs (`*.vercel.app`), either add each preview origin + matching redirect URI in Google Cloud or rely on a stable staging domain.

Optional **magic link** email: set `EMAIL_SERVER` and `EMAIL_FROM` (see `.env.example`).

## Application hosting

Typical setup: **Vercel** (or similar) for the Next.js app + external Postgres. Same codebase as local; only environment variables and database URL change.

## Restricted routes

Authenticated pages (`/dashboard`, `/library`, `/stats`, `/settings`, `/connect`, `/recommend`) are protected by middleware. API routes validate the session and return `401` when unauthenticated. Unauthenticated visitors to those paths are redirected to `/login` with a `callbackUrl` back to the requested path.

The public **landing** is at `/` (everyone); signed-in users can open `/` or go straight to `/dashboard` after sign-in.
