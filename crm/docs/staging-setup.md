# Staging setup runbook (about 30 minutes, all in the browser)

Goal: a second Supabase project that behaves like your website project, where every CRM change is tried first.
**Nothing here touches production.** Do one step, then tell me the result before the next.

## Before you start: check your Supabase plan
Supabase's free plan allows **2 active projects**. You already use two (the website and the Emailer). Open https://supabase.com/dashboard/projects and look:
- If you are on Pro (or can pay for one more project): go ahead.
- If you are on Free with two projects: you cannot add a third. Tell me, and we choose between upgrading, or using the local test harness only until Phase 1 (it already proves the migrations; staging is the extra safety net). **Do not pause or delete the Emailer or website project.**

## Steps
1. **Create the project.** Supabase -> New project -> name `fineboyproducer-staging`, any region, new database password (save it in your password manager; do not send it to me). Wait until it finishes starting.
2. **Check you are in staging.** The project name at the top-left must say `fineboyproducer-staging`. Every SQL step below is run here, never in the production project (`nynedxlhwephelzckjoe`).
3. **Mark it staging.** SQL Editor -> New query -> paste all of `crm/sql/staging/00_staging_marker.sql` -> Run. Expect one row: `marked_as = staging`. (If you see `REFUSING ... looks like PRODUCTION`, you are in the wrong project. Stop.)
4. **Rebuild the existing analytics.** Run these existing files one at a time, in this order, each as its own query:
   `dash/setup.sql` -> `dash/migration-b.sql` -> `dash/migration-c.sql` -> `dash/migration-d.sql`.
   Before running `dash/setup.sql`, replace `CHANGE-THIS-PASSCODE` with a throwaway staging passcode (not your production one).
5. **Rebuild the live registrations table.** Run `crm/sql/staging/01_event_registrations_staging.sql`.
6. **Apply the foundation.** Run `crm/sql/migrations/001_foundation.sql`. Expect one row for `001_foundation` with `applied_env = staging`.
7. **Verify.** Run `crm/sql/verify/001_verify.sql`. Every row must say PASS. Send me a screenshot or the text.
8. **Permissions audit.** Run `crm/sql/verify/002_permissions_audit.sql` (read-only). Every row must say PASS or INFO; any FAIL means stop.
9. **Try the rollback (optional but recommended once).** Run `crm/sql/rollback/001_foundation_down.sql`, then run 001 again.

## What I will need from you later (not now)
Staging project URL and its publishable key (safe to share). The `service_role` key and database password stay with you: they go only into Supabase/Render secrets.
