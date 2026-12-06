-- Rollback for 001_foundation. Removes ONLY the objects 001 created. Existing tables and data are not touched.
-- It deliberately keeps crm_env_marker (that belongs to the staging setup, not to migration 001).
do $$ begin
  if exists (select 1 from public.crm_migrations where id <> '001_foundation') then
    raise exception 'Later CRM migrations are still applied. Roll those back first (newest first).';
  end if;
end $$;

drop function if exists public.crm_assert_env();
drop function if exists public.crm_set_updated_at();
drop table if exists public.crm_audit_log;
drop table if exists public.crm_migrations;
select 'rolled back 001_foundation' as result;
