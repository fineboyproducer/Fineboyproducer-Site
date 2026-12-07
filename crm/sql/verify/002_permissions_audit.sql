-- READ-ONLY permissions audit for the CRM objects and the existing browser-facing tables.
-- Run on STAGING after 001. Returns one row per check; the last column must say PASS for every row.
-- (Rows marked INFO just show a fact and are not pass/fail.)
with
roles(role) as (values ('anon'), ('authenticated')),
privs(priv) as (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')),
crm_tables as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'crm\_%'
),
crm_funcs as (
  select p.oid, p.proname, p.prosecdef, p.proconfig, pg_get_function_identity_arguments(p.oid) as args
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'crm\_%'
),
rows_ as (
  -- 1. RLS on every CRM table
  select 'CRM table' as area, relname::text as object, 'row level security enabled' as check_name, 'true' as expected,
         relrowsecurity::text as actual from crm_tables
  union all
  -- 2. No policies on CRM tables (deny-all)
  select 'CRM table', t.relname, 'number of RLS policies', '0',
         (select count(*) from pg_policies p where p.schemaname='public' and p.tablename=t.relname)::text from crm_tables t
  union all
  -- 3. anon / authenticated hold no privilege of any kind on CRM tables
  select 'CRM table', t.relname, r.role || ' has any table privilege', 'false',
         exists (select 1 from privs p where has_table_privilege(r.role, t.oid, p.priv))::text
  from crm_tables t cross join roles r
  union all
  -- 4. ...nor on their sequences (identity columns)
  select 'CRM sequence', s.relname::text, r.role || ' has any sequence privilege', 'false',
         (has_sequence_privilege(r.role, s.oid, 'USAGE') or has_sequence_privilege(r.role, s.oid, 'SELECT') or has_sequence_privilege(r.role, s.oid, 'UPDATE'))::text
  from pg_class s join pg_namespace n on n.oid = s.relnamespace cross join roles r
  where n.nspname='public' and s.relkind='S' and s.relname like 'crm\_%'
  union all
  -- 5. Nobody but the owner/service can execute CRM functions
  select 'CRM function', f.proname || '(' || f.args || ')', r.role || ' can execute', 'false',
         has_function_privilege(r.role, f.oid, 'EXECUTE')::text
  from crm_funcs f cross join roles r
  union all
  -- 6. Any SECURITY DEFINER CRM function must pin its search_path
  select 'CRM function', f.proname || '(' || f.args || ')', 'security definer functions pin search_path', 'true',
         (not f.prosecdef or coalesce(f.proconfig::text, '') like '%search_path%')::text from crm_funcs f
  union all
  -- 7. Existing browser-facing tables still behave as designed (insert-only for the public key)
  select 'Existing table', 'fp_events', 'anon can INSERT / cannot SELECT,UPDATE,DELETE', 'true',
         (has_table_privilege('anon','public.fp_events','INSERT') and not has_table_privilege('anon','public.fp_events','SELECT')
          and not has_table_privilege('anon','public.fp_events','UPDATE') and not has_table_privilege('anon','public.fp_events','DELETE'))::text
  union all
  select 'Existing table', 'event_registrations', 'anon can INSERT / cannot SELECT,UPDATE,DELETE', 'true',
         (has_table_privilege('anon','public.event_registrations','INSERT') and not has_table_privilege('anon','public.event_registrations','SELECT')
          and not has_table_privilege('anon','public.event_registrations','UPDATE') and not has_table_privilege('anon','public.event_registrations','DELETE'))::text
  union all
  select 'Existing table', 'fp_payments', 'row level security enabled', 'true',
         (select relrowsecurity::text from pg_class where oid = 'public.fp_payments'::regclass)
  union all
  select 'Existing table', 'fp_payments', 'number of RLS policies (none = browser key sees no rows)', '0',
         (select count(*) from pg_policies where schemaname='public' and tablename='fp_payments')::text
  union all
  select 'INFO', 'fp_payments', 'anon holds table grants (blocked only by RLS; a later hardening step may revoke them)', 'n/a',
         exists (select 1 from privs p where has_table_privilege('anon','public.fp_payments',p.priv))::text
  union all
  -- 8. Facts for the record
  select 'INFO', 'crm_env_marker', 'environment', 'staging', (select env from public.crm_env_marker)
  union all
  select 'INFO', 'CRM tables found', 'count (Phase 0 expects 3)', '3', (select count(*) from crm_tables)::text
)
select area, object, check_name, expected, actual,
       case when area = 'INFO' then 'INFO'
            when expected = actual then 'PASS' else 'FAIL' end as result
from rows_
order by (case when area='INFO' then 1 else 0 end), area, object, check_name;
