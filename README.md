# Money & Me (personal-use branch)

A personal budgeting app for two people. No accounts or logins: one shared passcode unlocks sync.

## How it works
- All data lives on the device first (AsyncStorage), so the app works fully offline.
- Every change is also queued in a persistent outbox and uploaded to Supabase when online
  (retried on reconnect, app foreground, and every 20s). The other phone's changes are pulled the same way.
- Access control: each request sends an `x-app-passcode` header; Postgres RLS compares it to a bcrypt hash
  (`supabase/schema.sql`). The embedded anon key is useless without the passcode.
- With no Supabase env vars set, the app runs on-device only.

## Setup
1. Create a Supabase project, open the SQL Editor, run `supabase/schema.sql`, then run the commented
   `insert into app_secret ...` statement with your own long random passphrase (20+ chars; no rate limiting).
2. Put `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` (see `.env.example`;
   never the service_role key).
3. `npm install && npx expo run:ios` (or build for your phones). Enter the passcode once per device.

Web: `npx expo export -p web` produces a static site (untested: Skia charts on web, and Supabase CORS for the
custom header). The passcode is entered at runtime, never bundled.
