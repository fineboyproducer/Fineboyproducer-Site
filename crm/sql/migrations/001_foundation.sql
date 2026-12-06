-- CRM migration 001: foundation. PURELY ADDITIVE. Safe to run twice.
-- Creates only: crm_migrations, crm_audit_log, crm_set_updated_at(), crm_assert_env().
-- It does not touch, alter or read any existing table (fp_events, fp_payments, event_registrations, ...).
-- Rollback: sql/rollback/001_foundation_down.sql
--
-- Run order on staging: staging/00_staging_marker.sql, then (staging only) the existing dash/*.sql scripts and
-- staging/01_event_registrations_staging.sql, then THIS file. Production is NOT authorised yet.

do $$ begin
  if to_regclass('public.crm_env_marker') is null then
    raise exception 'REFUSING: this database has no environment marker. CRM migrations only run where the marker exists (staging now; production only after explicit written authorisation).';
  end if;
end $$;

create table if not exists public.crm_migrations (
  id          text primary key,                 -- e.g. '001_foundation'
  applied_env text not null,                    -- copied from crm_env_marker at the time
  applied_at  timestamptz not null default now(),
  notes       text
);

create table if not exists public.crm_audit_log (   -- who did what, for sensitive server-side operations (written by Edge Functions)
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  actor   text not null,                        -- e.g. 'crm-ingest', 'paystack-webhook', 'admin'
  action  text not null,
  detail  jsonb
);
create index if not exists crm_audit_log_at_idx on public.crm_audit_log (at);

-- Shared trigger function for updated_at columns (used by Phase 1 tables).
create or replace function public.crm_set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- Every later migration starts with:  select public.crm_assert_env();
create or replace function public.crm_assert_env() returns text
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  if to_regclass('public.crm_env_marker') is null then
    raise exception 'REFUSING: no environment marker on this database.';
  end if;
  select env into e from public.crm_env_marker;
  if e is null then raise exception 'REFUSING: environment marker is empty.'; end if;
  return e;
end $$;

-- Deny-all: only the service role (Edge Functions) and database owner may touch these.
alter table public.crm_migrations enable row level security;
alter table public.crm_audit_log  enable row level security;
revoke all on public.crm_migrations from anon, authenticated;
revoke all on public.crm_audit_log  from anon, authenticated;
revoke all on function public.crm_set_updated_at() from public, anon, authenticated;
revoke all on function public.crm_assert_env()     from public, anon, authenticated;   -- Supabase grants new functions to anon by default, so name the roles

insert into public.crm_migrations (id, applied_env, notes)
select '001_foundation', env, 'Phase 0 foundation' from public.crm_env_marker
on conflict (id) do nothing;

select id, applied_env, applied_at from public.crm_migrations order by applied_at;
