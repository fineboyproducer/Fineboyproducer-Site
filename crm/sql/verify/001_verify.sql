-- READ-ONLY. Paste into the SQL Editor after running 001. Every row should say PASS.
with checks as (
  select 'environment marker present' as check_name,
         (to_regclass('public.crm_env_marker') is not null) as ok
  union all select 'crm_migrations exists',  to_regclass('public.crm_migrations') is not null
  union all select 'crm_audit_log exists',   to_regclass('public.crm_audit_log')  is not null
  union all select '001 recorded in ledger', exists (select 1 from public.crm_migrations where id = '001_foundation')
  union all select 'RLS on for every crm_* table',
         not exists (select 1 from pg_tables where schemaname='public' and tablename like 'crm\_%' and not rowsecurity)
  union all select 'anon has NO privileges on crm_* tables',
         not exists (select 1 from information_schema.role_table_grants
                     where table_schema='public' and table_name like 'crm\_%' and grantee in ('anon','authenticated'))
  union all select 'anon cannot run crm_assert_env()',
         not has_function_privilege('anon', 'public.crm_assert_env()', 'execute')
  union all select 'existing fp_events still present',  to_regclass('public.fp_events') is not null
  union all select 'existing fp_payments still present', to_regclass('public.fp_payments') is not null
)
select check_name, case when ok then 'PASS' else 'FAIL' end as result from checks;
