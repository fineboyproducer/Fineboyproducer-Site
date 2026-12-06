# CRM changelog
## 2026-12-06 Phase 0 (staging + foundation) — NOT deployed anywhere
- Added `crm/` module: staging marker, rebuilt `event_registrations` (staging), migration `001_foundation`, rollback, verify, production read-only preflight, local test harness.
- Database changes (staging only, when you run them): `crm_env_marker`, `crm_migrations`, `crm_audit_log`, functions `crm_set_updated_at()`, `crm_assert_env()`. No existing table is altered.
- Existing site files changed: none.
