-- READ-ONLY. Safe to run on PRODUCTION: it only reads. Run each block separately and keep the results.
-- Purpose: (a) record exactly what exists today before any change, (b) confirm the "Unverified" items in the report.

-- 1. Tables and functions that exist
select table_name from information_schema.tables where table_schema='public' order by 1;
select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1;

-- 2. RLS status and policies
select tablename, rowsecurity from pg_tables where schemaname='public' order by 1;
select tablename, policyname, cmd, roles from pg_policies where schemaname='public' order by 1,2;

-- 3. event_registrations definition (compare with sql/staging/01_event_registrations_staging.sql)
select column_name, data_type, is_nullable, column_default
from information_schema.columns where table_schema='public' and table_name='event_registrations' order by ordinal_position;
select indexname, indexdef from pg_indexes where schemaname='public' and tablename='event_registrations';

-- 4. Row counts BEFORE any change (save these; compare after each production step)
select 'fp_events' as t, count(*) from public.fp_events
union all select 'fp_payments', count(*) from public.fp_payments
union all select 'event_registrations', count(*) from public.event_registrations;
select max(paid_at) as last_verified_payment from public.fp_payments;

-- 5. Anything already named crm_* (should be empty before Phase 1)
select table_name from information_schema.tables where table_schema='public' and table_name like 'crm\_%';
