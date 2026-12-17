# Money & Me (personal-use)

A personal budgeting app for two people, as an iPhone app and a desktop web app that share one Supabase
database. No accounts or logins: one shared passcode unlocks sync.

| Folder | What it is |
| --- | --- |
| [`ios/`](ios) | Expo / React Native iPhone app (`npx expo run:ios`). See its README. |
| [`web/`](web) | npm-workspaces project: the desktop web app (`packages/web`), shared logic (`packages/shared`), and the retired AWS/Cognito API (`packages/backend`, unused). See `web/packages/web/README.md`. |
| [`supabase/`](supabase) | `schema.sql` — tables, RLS and the passcode check, used by both apps. |

## Shared setup (once)
1. Create a Supabase project, open the SQL Editor, run `supabase/schema.sql`, then run the commented
   `insert into app_secret ...` statement with your own long random passphrase (20+ chars; there is no rate limiting).
   If you set the project up before rollover/funds existed, re-run the `alter table categories add column ...`
   statements in that file.
2. iOS: put `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `ios/.env.local`.
   Web: put `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `web/packages/web/.env.local` (see `.env.example`).
   Use the anon/publishable key, never the service_role key.
3. Enter the passcode once per device / browser.

With no Supabase env vars set, each app runs on its own device or browser only (no sync).

## Keeping the two in step
The pure logic (types, presenters, budget/rollover/fund and goal math, colours, icons, migrations) is written once in
`web/packages/shared` and copied by hand into `ios/` (each copied file starts with a `SOURCE OF TRUTH` comment naming
the original). UI is separate: the iPhone app pushes screens, the web app uses modals and side panels for the same
features.
