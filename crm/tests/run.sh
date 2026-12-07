#!/usr/bin/env bash
# Runs every Phase 0 SQL file against a THROWAWAY local PostgreSQL 16 (never a Supabase project).
# Emulates Supabase's roles (anon, authenticated, service_role) and replays the existing dash/*.sql scripts first,
# so the tests prove the migration is additive on top of the real existing schema.
# Usage: bash crm/tests/run.sh      (needs postgresql-16 server binaries and psql)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; CRM="$HERE/.."; SITE="$CRM/.."
PGBIN=/usr/lib/postgresql/16/bin; PORT=54399; DATA="$(mktemp -d /tmp/crmtest.XXXXXX)"
chown postgres "$DATA"
cleanup(){ runuser -u postgres -- "$PGBIN/pg_ctl" -D "$DATA" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
runuser -u postgres -- "$PGBIN/initdb" -D "$DATA" --auth=trust -U postgres >/dev/null
runuser -u postgres -- "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=127.0.0.1" -l "$DATA/log" -w start >/dev/null
P() { psql -h 127.0.0.1 -p $PORT -U postgres -v ON_ERROR_STOP=1 -q -X "$@"; }
FAILS=0
expect_fail() { # description, file/sql mode, expected message fragment
  local desc="$1" msg="$3" out
  if [ "$2" = "-f" ]; then out=$(P -d "$DB" -f "$4" 2>&1 || true); else out=$(P -d "$DB" -c "$4" 2>&1 || true); fi
  if echo "$out" | grep -q "$msg"; then echo "PASS  $desc"; else echo "FAIL  $desc"; echo "$out" | head -5; FAILS=$((FAILS+1)); fi
}
ok() { echo "PASS  $1"; }
bad() { echo "FAIL  $1"; FAILS=$((FAILS+1)); }
newdb() { DB="$1"; P -d postgres -c "create database $DB" ; P -d "$DB" -c "
  do \$\$ begin
    if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  end \$\$;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;"; }   # same permissive defaults Supabase uses

echo "=== A. Staging build + migration ==="
newdb stg
P -d stg -f "$CRM/sql/staging/00_staging_marker.sql" >/dev/null && ok "staging marker created"
P -d stg -f "$SITE/dash/setup.sql" >/dev/null && P -d stg -f "$SITE/dash/migration-b.sql" >/dev/null \
  && P -d stg -f "$SITE/dash/migration-c.sql" >/dev/null && P -d stg -f "$SITE/dash/migration-d.sql" >/dev/null && ok "existing dash/setup + migration-b/c/d replay cleanly"
P -d stg -f "$CRM/sql/staging/01_event_registrations_staging.sql" >/dev/null && ok "event_registrations staging table created"

# Seed "existing" data the way production would hold it
P -d stg >/dev/null <<'SQL'
insert into public.fp_events (visitor_id,session_id,page,event,source,device,campaign) values
 ('v1','s1','/live','pageview','instagram','mobile','nov-launch'),('v1','s1','/live','lead','instagram','mobile','nov-launch'),('v2','s2','/bundle','pageview','direct','desktop',null);
insert into public.fp_payments (reference,amount_ngn,channel) values ('ref_1',35000,'card'),('ref_2',27750,'bank');
insert into public.event_registrations (first_name,email,whatsapp,event_name,event_date) values ('Ada','ada@example.com','+2348000000000','Live','2026-12-11');
SQL
SNAP="select md5(string_agg(t::text, '|' order by t::text)) from (select * from public.fp_events) t"
SNAP2="select md5(string_agg(t::text, '|' order by t::text)) from (select * from public.fp_payments) t"
SNAP3="select md5(string_agg(t::text, '|' order by t::text)) from (select * from public.event_registrations) t"
snap() { echo "$(P -d stg -At -c "$SNAP")$(P -d stg -At -c "$SNAP2")$(P -d stg -At -c "$SNAP3")"; }
BEFORE=$(snap)
DASH_BEFORE=$(P -d stg -At -c "select public.fp_dashboard('CHANGE-THIS-PASSCODE',30)::text")

P -d stg -f "$CRM/sql/migrations/001_foundation.sql" >/dev/null && ok "001_foundation applies"
P -d stg -f "$CRM/sql/migrations/001_foundation.sql" >/dev/null && ok "001_foundation is idempotent (second run succeeds)"
[ "$(P -d stg -At -c "select count(*) from crm_migrations")" = 1 ] && ok "ledger has exactly one row after two runs" || bad "ledger row count"
[ "$BEFORE" = "$(snap)" ] && ok "existing fp_events / fp_payments / event_registrations data byte-identical after migration" || bad "existing data changed"
[ "$DASH_BEFORE" = "$(P -d stg -At -c "select public.fp_dashboard('CHANGE-THIS-PASSCODE',30)::text")" ] && ok "existing dashboard function output unchanged" || bad "dashboard output changed"
P -d stg -f "$CRM/sql/verify/001_verify.sql" -At | tee /tmp/verify.out >/dev/null
if grep -q FAIL /tmp/verify.out; then bad "verify script reports FAIL"; cat /tmp/verify.out; else [ "$(grep -c PASS /tmp/verify.out)" = 9 ] && ok "verify script: all 9 checks PASS" || bad "verify script check count"; fi

echo "=== B. Existing public behaviour still works as anon ==="
P -d stg -c "set role anon; insert into public.fp_events (visitor_id,session_id,page,event) values ('v9','s9','/','pageview')" >/dev/null && ok "anon can still insert fp_events"
P -d stg -c "set role anon; insert into public.event_registrations (first_name,email,event_name,event_date) values ('Bo','bo@example.com','Live','2026-12-11')" >/dev/null && ok "anon can still insert event_registrations"
expect_fail "anon cannot read fp_events" -c "permission denied" "set role anon; select * from public.fp_events"
expect_fail "anon cannot read event_registrations (no leads leak)" -c "permission denied" "set role anon; select * from public.event_registrations"

echo "=== C. CRM objects are locked down ==="
for t in crm_audit_log crm_migrations crm_env_marker; do
  expect_fail "anon cannot read $t" -c "permission denied" "set role anon; select * from public.$t"
  expect_fail "authenticated cannot read $t" -c "permission denied" "set role authenticated; select * from public.$t"
done
expect_fail "anon cannot write crm_audit_log" -c "permission denied" "set role anon; insert into public.crm_audit_log(actor,action) values ('x','y')"
expect_fail "anon cannot call crm_assert_env()" -c "permission denied" "set role anon; select public.crm_assert_env()"
P -d stg -c "select public.crm_assert_env()" -At | grep -q staging && ok "owner/service path: crm_assert_env() returns 'staging'"
P -d stg -c "set role service_role; insert into public.crm_audit_log(actor,action,detail) values ('test','ping','{}')" >/dev/null && ok "service_role can write crm_audit_log (Edge Function path)"

echo "=== D. Rollback ==="
P -d stg -f "$CRM/sql/rollback/001_foundation_down.sql" >/dev/null && ok "rollback runs"
[ "$(P -d stg -At -c "select count(*) from information_schema.tables where table_schema='public' and table_name in ('crm_audit_log','crm_migrations')")" = 0 ] && ok "rollback removed the CRM tables" || bad "rollback left tables"
[ "$BEFORE" != "$(snap)" ] && echo "(note: snapshot differs only because section B inserted two test rows)" >/dev/null
[ "$(P -d stg -At -c "select count(*) from public.fp_events")" = 4 ] && ok "existing fp_events rows intact after rollback (3 seeded + 1 test)" || bad "fp_events rows lost"
P -d stg -f "$CRM/sql/migrations/001_foundation.sql" >/dev/null && ok "re-apply after rollback works"

echo "=== E. Production safety guards ==="
newdb prodlike
P -d prodlike -f "$SITE/dash/setup.sql" >/dev/null
P -d prodlike -c "insert into public.fp_events (visitor_id,session_id,page,event) select 'v'||g,'s'||g,'/','pageview' from generate_series(1,60) g" >/dev/null
expect_fail "marker script REFUSES a database that looks like production" -f "REFUSING" "$CRM/sql/staging/00_staging_marker.sql"
expect_fail "migration REFUSES a database with no marker" -f "no environment marker" "$CRM/sql/migrations/001_foundation.sql"
[ "$(P -d prodlike -At -c "select count(*) from information_schema.tables where table_schema='public' and table_name like 'crm\_%'")" = 0 ] && ok "refused runs left no CRM objects behind" || bad "objects leaked into prod-like db"
newdb payprod
P -d payprod -f "$SITE/dash/setup.sql" >/dev/null; P -d payprod -f "$SITE/dash/migration-b.sql" >/dev/null; P -d payprod -f "$SITE/dash/migration-d.sql" >/dev/null
P -d payprod -c "insert into public.fp_payments (reference,amount_ngn) values ('real_1',35000)" >/dev/null
expect_fail "marker script REFUSES a database that already holds payments" -f "REFUSING" "$CRM/sql/staging/00_staging_marker.sql"

echo "=== F. Permissions audit ==="
P -d stg -f "$CRM/sql/verify/002_permissions_audit.sql" -At -F '|' > /tmp/audit.out
if grep -q '|FAIL$' /tmp/audit.out; then bad "permissions audit has FAIL rows"; grep '|FAIL$' /tmp/audit.out; else ok "permissions audit: no FAIL rows ($(grep -c '|PASS$' /tmp/audit.out) PASS)"; fi
P -d stg -c "grant select on public.crm_audit_log to anon" >/dev/null
P -d stg -f "$CRM/sql/verify/002_permissions_audit.sql" -At -F '|' | grep -q 'crm_audit_log|anon has any table privilege|false|true|FAIL' && ok "audit catches a deliberately granted anon SELECT (negative test)" || bad "audit missed a bad grant"
P -d stg -c "revoke all on public.crm_audit_log from anon" >/dev/null

echo; if [ "$FAILS" = 0 ]; then echo "ALL TESTS PASSED"; else echo "$FAILS TEST(S) FAILED"; exit 1; fi
