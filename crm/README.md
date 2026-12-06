# Growth Engine CRM (additive module)

Lives beside the website; nothing here is loaded by any page yet. Phase 0 contains SQL and docs only.

- `sql/staging/`      staging-only setup (marker + a rebuilt `event_registrations`). Never run on production.
- `sql/migrations/`   numbered, additive, idempotent migrations. Each refuses to run on a database with no environment marker.
- `sql/rollback/`     one down-script per migration (newest first).
- `sql/verify/`       read-only PASS/FAIL checks to run after each migration.
- `sql/preflight/`    read-only checks safe on production (capture "before" state).
- `tests/run.sh`      applies everything to a throwaway local Postgres and checks the guarantees.
- `docs/`             staging runbook and per-phase reports.

Rules: no production migration without written authorisation; no secrets in this folder; every change logged in `CHANGELOG.md`.
