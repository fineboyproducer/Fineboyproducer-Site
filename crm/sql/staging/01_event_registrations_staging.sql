-- STAGING ONLY. Rebuilds the website's live-registration table so staging behaves like production.
-- RECONSTRUCTED from the website code (live/index.html payload, the Emailer's export function and its runbook).
-- The original production SQL is not in the repo. Compare with production using
-- sql/preflight/production_readonly_checks.sql (section 3) and correct this file if they differ.

do $$ begin
  if to_regclass('public.crm_env_marker') is null or (select env from public.crm_env_marker) <> 'staging' then
    raise exception 'Run sql/staging/00_staging_marker.sql first, on the staging project only.';
  end if;
end $$;

create table if not exists public.event_registrations (
  id               bigint generated always as identity primary key,
  first_name       text not null,
  email            text not null,
  whatsapp         text,
  artist_name      text,
  event_name       text not null,
  event_date       date,
  registered_at    timestamptz not null default now(),
  unsubscribed_at  timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid()
);
create unique index if not exists event_registrations_email_event_date_uniq
  on public.event_registrations (lower(email), event_name, event_date);

alter table public.event_registrations enable row level security;
drop policy if exists event_registrations_insert on public.event_registrations;
create policy event_registrations_insert on public.event_registrations for insert to anon, authenticated with check (true);
revoke all on public.event_registrations from anon, authenticated;
grant insert on public.event_registrations to anon, authenticated;
