# Money & Me — web (personal-use)

The desktop web version of the budgeting app. No accounts or logins: one shared passcode unlocks sync, exactly
like the iPhone app in `../../../ios`.

## How it works
- All data lives in this browser first (localStorage), so the app works fully offline.
- Every change is also queued in a persistent outbox and uploaded to Supabase when online (retried when the
  browser reconnects, when the tab becomes visible again, and every 20s). The other person's changes are pulled the same way.
- Access control: each request sends an `x-app-passcode` header; Postgres RLS compares it to a bcrypt hash
  (`../../../supabase/schema.sql`, shared with the iPhone app). The embedded anon key is useless without the passcode,
  and the passcode itself is typed at runtime — never bundled.
- With no Supabase env vars set, the app runs in this browser only.
- The color scheme, "require named transactions", the Budget card view and the manual balance correction are
  per-browser display settings and are never synced.

## Setup
1. Set up Supabase once (see the repo-root README), then copy `.env.example` to `.env.local` and fill in
   `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
2. From `web/`: `npm install`, then `npm run dev` (or `npm run build` for a static site in `packages/web/dist`).
3. Enter the passcode once per browser.

Browsers send a CORS preflight for the custom `x-app-passcode` header; if requests are blocked, check that your
Supabase project's API allows that header (untested).

## Scripts (run in `packages/web`)
- `npm run dev` / `npm run build` / `npm run lint`
- `npm test` — vitest (offline-first sync adapter)

The shared logic (types, budget/rollover/fund math, presenters) lives in `../shared` and has its own jest suite
(`npm test -w @budget/shared` from `web/`).

`../backend` is the old AWS/Cognito sync API from before the passcode + Supabase setup. Nothing in the web app
uses it any more; it is kept only for reference and can be deleted.
