-- Run this once in the Supabase dashboard (SQL Editor).
--
-- Access model: there are no user accounts. Every request carries an `x-app-passcode` header;
-- RLS allows a row operation only if that header matches the bcrypt hash in app_secret.
-- The anon/publishable key embedded in the app can do nothing without the passcode.

create extension if not exists pgcrypto with schema extensions;

-- One-row table holding the passcode hash. RLS on + no policies = invisible to the anon key.
create table if not exists app_secret (
  id boolean primary key default true check (id),
  pass_hash text not null
);
alter table app_secret enable row level security;
revoke all on app_secret from anon, authenticated;

-- Set (or change) the passcode — use a long random passphrase (20+ chars); there is no rate limiting.
-- Replace the placeholder, then run:
--
--   insert into app_secret (pass_hash) values (extensions.crypt('YOUR-LONG-PASSPHRASE', extensions.gen_salt('bf')))
--   on conflict (id) do update set pass_hash = excluded.pass_hash;

create or replace function app_authorized() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1 from app_secret
    where pass_hash = crypt(
      coalesce(current_setting('request.headers', true)::json ->> 'x-app-passcode', ''),
      pass_hash
    )
  );
$$;
revoke all on function app_authorized() from public;
grant execute on function app_authorized() to anon, authenticated;

-- Lets the app tell "wrong passcode" apart from "offline" on first launch.
create or replace function check_passcode() returns boolean
language sql stable security invoker as $$ select app_authorized(); $$;
grant execute on function check_passcode() to anon, authenticated;

create table if not exists categories (
  id text primary key,
  name text not null,
  color text not null,
  icon text not null,
  weekly_budget_cents bigint,
  monthly_override_cents bigint,
  is_goal boolean not null default false
);

-- Rollover + funds (added later). Safe to re-run on an existing database.
alter table categories add column if not exists rollover boolean;
alter table categories add column if not exists rollover_max_cents bigint;
alter table categories add column if not exists rollover_start text;
alter table categories add column if not exists is_fund boolean;
alter table categories add column if not exists fund_deposited_cents bigint;

create table if not exists goals (
  id text primary key,
  name text not null,
  target_cents bigint not null,
  weekly_contribution_cents bigint not null,
  weeks_target integer not null,
  category_id text not null,
  created_at text not null,
  creation_mode text not null
);

create table if not exists transactions (
  id text primary key,
  series_id text,
  mode text not null check (mode in ('spent', 'earned')),
  amount_cents bigint not null,
  title text not null,
  date text not null,
  category_id text
);
create index if not exists transactions_date_idx on transactions (date);

-- RLS: every row operation requires the correct passcode header.
-- `(select app_authorized())` (not a bare call) makes Postgres evaluate the bcrypt check once per
-- query instead of once per row; the bare form timed out on tables with thousands of rows.
alter table categories enable row level security;
drop policy if exists passcode_all on categories;
create policy passcode_all on categories for all to anon
  using ((select app_authorized())) with check ((select app_authorized()));
grant select, insert, update, delete on categories to anon;

alter table goals enable row level security;
drop policy if exists passcode_all on goals;
create policy passcode_all on goals for all to anon
  using ((select app_authorized())) with check ((select app_authorized()));
grant select, insert, update, delete on goals to anon;

alter table transactions enable row level security;
drop policy if exists passcode_all on transactions;
create policy passcode_all on transactions for all to anon
  using ((select app_authorized())) with check ((select app_authorized()));
grant select, insert, update, delete on transactions to anon;

-- Small key/value settings shared by every device (currently just the manual balance adjustment).
create table if not exists settings (
  id text primary key,
  value text not null
);
alter table settings enable row level security;
drop policy if exists passcode_all on settings;
create policy passcode_all on settings for all to anon
  using ((select app_authorized())) with check ((select app_authorized()));
grant select, insert, update, delete on settings to anon;
