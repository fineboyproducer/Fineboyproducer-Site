# Phase 0 report: staging and database foundation

**Status:** built and tested locally. Not deployed to any Supabase project. Nothing in production was read or changed.

## Files changed
Existing files changed: **none**. New (all under `crm/`): README.md, CHANGELOG.md, docs/staging-setup.md, docs/phase-0.md, sql/staging/00_staging_marker.sql, sql/staging/01_event_registrations_staging.sql, sql/migrations/001_foundation.sql, sql/rollback/001_foundation_down.sql, sql/verify/001_verify.sql, sql/preflight/production_readonly_checks.sql, tests/run.sh.

## Database changes (staging only, when you run them)
| Object | Purpose |
|---|---|
| `crm_env_marker` | One-row marker (`staging` / `production`). Every migration refuses to run without it. |
| `crm_migrations` | Ledger of applied migrations and the environment each ran in. |
| `crm_audit_log` | Server-side record of sensitive operations (written by Edge Functions later). |
| `crm_set_updated_at()` | Shared trigger for Phase 1 tables. |
| `crm_assert_env()` | Called at the top of every later migration. |
All have RLS on and no access for `anon`/`authenticated`. No existing table is altered.

## Tests performed (`bash crm/tests/run.sh`, 33 checks, all pass)
Run on a throwaway local PostgreSQL 16 with emulated Supabase roles and default grants, after replaying the real `dash/setup.sql` + `migration-b/c/d.sql`:
- Migration applies, applies twice (idempotent), ledger has one row.
- Existing `fp_events`, `fp_payments`, `event_registrations` data identical before vs after (hash compared); `fp_dashboard()` output identical.
- Browser-key behaviour unchanged: anon can still insert events and registrations, still cannot read them.
- `anon` and `authenticated` cannot read or write any CRM table or call `crm_assert_env()`; `service_role` can write the audit log.
- Rollback removes only the CRM objects and leaves existing rows; re-apply works.
- Guards: the staging marker refuses a database holding more than 50 events or any payment; the migration refuses a database with no marker and leaves no objects behind.

Permissions audit (`002_permissions_audit.sql`): checks RLS, policies, role grants, sequences and function execute rights for every CRM object and the existing browser-facing tables; tested to fail on a deliberately granted anon SELECT.

**Not tested:** a real Supabase project (Auth/PostgREST layer, Edge Functions). Staging step 7 covers the SQL side; Edge Functions arrive in Phase 2.

## Deployment instructions
Follow `docs/staging-setup.md`. Production: **not authorised, no instructions issued.**

## Rollback
`sql/rollback/001_foundation_down.sql` (staging). To discard staging entirely: delete the staging project. Production is unaffected either way.

## Outstanding risks
1. **Staging project capacity:** free plan allows 2 projects and you use 2. Needs a decision (see runbook).
2. **`event_registrations` is reconstructed**, not copied. Run `sql/preflight/production_readonly_checks.sql` section 3 on production (read-only) and compare; fix `01_event_registrations_staging.sql` if they differ. Phase 2 depends on it.
3. **Staging vs production drift:** production's `unsubscribe` Edge Function and any manual dashboard edits are not reproducible from the repo.
4. **Dashboard passcode brute-force** (report finding 1) is not addressed in Phase 0. Plan: new Phase 4 RPCs return an error object (a raised error rolls back the attempt log) and lock out after repeated failures.
5. **Marker is a guard, not a permission system.** Someone with SQL access can still insert a `production` marker. Production authorisation remains a process step: I will not issue that script without your explicit go-ahead.
6. Local tests use plain Postgres, so Supabase-specific behaviour is verified only once staging exists.
