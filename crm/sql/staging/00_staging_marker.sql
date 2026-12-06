-- STAGING ONLY. Run this FIRST, on the STAGING Supabase project, and nowhere else.
-- It marks this database as "staging". Every CRM migration refuses to run on a database that has no marker,
-- so a production database can never be migrated by pasting a file into the wrong project.
--
-- This script also refuses to mark a database that looks like production (it already holds real traffic or
-- payments). If you see that error you are in the wrong project: stop and check the project name.

do $$
declare big_events boolean := false; has_payments boolean := false;
begin
  if to_regclass('public.fp_events') is not null then
    execute 'select count(*) > 50 from (select 1 from public.fp_events limit 51) t' into big_events;
  end if;
  if to_regclass('public.fp_payments') is not null then
    execute 'select exists (select 1 from public.fp_payments limit 1)' into has_payments;
  end if;
  if big_events or has_payments then
    raise exception 'REFUSING: this database already holds more than 50 analytics events or any payment rows, so it looks like PRODUCTION. Check you are in the staging project.';
  end if;
end $$;

create table if not exists public.crm_env_marker (
  only_row boolean primary key default true check (only_row),
  env      text not null check (env in ('staging', 'production')),
  set_at   timestamptz not null default now()
);
alter table public.crm_env_marker enable row level security;
revoke all on public.crm_env_marker from anon, authenticated;

insert into public.crm_env_marker (env) values ('staging') on conflict (only_row) do nothing;

do $$ begin
  if (select env from public.crm_env_marker) <> 'staging' then
    raise exception 'This database is already marked %, not staging. Stopping.', (select env from public.crm_env_marker);
  end if;
end $$;

select env as marked_as, set_at from public.crm_env_marker;
