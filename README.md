# CrossLib

**All your game libraries in one place.**

CrossLib aggregates your game collections from Steam, Epic Games, Xbox, GOG, PlayStation, Battle.net, and more into a single, beautiful dashboard. It provides rich statistics, a smart recommendation engine, and supports manual game import for platforms without a public API.

## Features

- **Steam** — sync via Steam Web API + SteamID
- **Xbox** — sync via OpenXBL API key
- **GOG** — auth-code paste flow (unofficial)
- **Epic Games** — auth-code paste flow (Heroic-compatible)
- **PlayStation** — NPSSO token paste flow
- **Battle.net** — official OAuth
- **Amazon Games / EA App / Ubisoft Connect** — manual search + add or CSV bulk import
- **IGDB metadata** — cover art, summaries, genres, average playtime, game modes
- **Recommendation engine** — filter by genre, session length, mood, or roll a random pick
- **Statistics dashboard** — playtime, genre breakdown, platform pie chart, monthly activity heatmap
- **Auto-sync** — Vercel Cron triggers every 6 hours for all connected accounts

## Quick start

### 1. Prerequisites

- Node.js 18+
- PostgreSQL database (e.g. [Neon](https://neon.tech) — free tier)
- Twitch Developer account (for IGDB API — free)

### 2. Clone and install

```bash
git clone <repo-url>
cd crosslib
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and fill in at minimum:

| Variable | How to get |
|---|---|
| `DATABASE_URL` | Your PostgreSQL connection string |
| `AUTH_SECRET` | Run `openssl rand -base64 32` |
| `ENCRYPTION_KEY` | Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `TWITCH_CLIENT_ID` + `TWITCH_CLIENT_SECRET` | [dev.twitch.tv](https://dev.twitch.tv/console/apps) — create an app, use "Other" category |
| `STEAM_WEB_API_KEY` | [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) |

Optional (for Google sign-in):

| Variable | How to get |
|---|---|
| `AUTH_GOOGLE_ID` + `AUTH_GOOGLE_SECRET` | [Google Cloud Console](https://console.cloud.google.com) → OAuth 2.0 credentials |

### 4. Database setup

```bash
npx prisma migrate dev --name init
```

### 5. Run dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deployment (Vercel + Neon)

1. Push to GitHub
2. Import in [Vercel](https://vercel.com)
3. Add all environment variables from `.env.example`
4. Deploy — Vercel Cron will auto-sync every 6 hours

## Platform connection guide

### Steam
Go to **Connect → Steam**, enter your SteamID64 (e.g. `76561198xxxxxxxxx`) or your vanity URL name. Your profile must be public, or use Steam OpenID login.

### Epic Games (auth-code paste)
1. Click **Open login page** on the Epic connect card
2. Log into your Epic account
3. You'll see a JSON response — copy the `authorizationCode` value
4. Paste it into CrossLib

### GOG (auth-code paste)
1. Click **Open login page**
2. Log in
3. You'll be redirected to a URL with `code=...` in it — copy that code
4. Paste it into CrossLib

### PlayStation Network (NPSSO)
1. Log into [store.playstation.com](https://store.playstation.com)
2. Open DevTools → Application → Cookies → find the `npsso` cookie
3. Copy the value and paste it into CrossLib

### Xbox (OpenXBL)
1. Go to [xbl.io](https://xbl.io) and sign in with your Xbox account
2. Copy your free API key
3. Paste it into CrossLib

### CSV import
Format: `name,platform,playtime_minutes` (header row required). Platform must be one of: `STEAM EPIC GOG XBOX PSN BATTLENET AMAZON EA UBISOFT OTHER`.

## Tech stack

- **Framework**: Next.js 15 (App Router) + TypeScript
- **UI**: Tailwind CSS + Radix UI + Recharts
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: Auth.js v5 (NextAuth) — email magic link + Google OAuth
- **Token encryption**: AES-256-GCM
- **Game metadata**: IGDB API (via Twitch)
- **Background sync**: Vercel Cron
- **Hosting**: Vercel + Neon (Postgres)

## License

MIT
