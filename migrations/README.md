# D1 migrations and schema baseline

## Current database state (2026-12-25)

- Production and staging both have 45 application tables, 35 indexes, and 44 triggers (Cloudflare's internal `_cf_KV` table is excluded).
- The user-defined SQLite objects now match across the two databases. Remaining differences in `sqlite_master.sql` are formatting-only differences in historical CREATE statements.
- Both databases have migration 16, 17, 18, and 19 recorded and applied.

## Versioned migrations preserved in this repository

- `0016_tenant_bound_auth_sessions.sql`: adds `auth_sessions.tenant_id`, indexes tenant/user lookup, and revokes legacy sessions that had no tenant scope.
- `0017_tenant_scoped_manager_and_ai_budget_triggers.sql`: installs nine database guards for manager/project/agent tenant consistency and the daily free-AI neuron ceiling.
- `0018_verified_user_text_chat_flag_seed.sql`: seeds the verified-user text-chat flag only when absent.\n- `0019_tenant_scoped_projects_tasks_runs_and_audit.sql`: adds 14 tenant-consistency guards for projects, tasks, manager assignments/delegations, environments, agent runs, approvals, and audit actors.

## Historical migrations 1–15

The live databases predate the checked-in migration directory. Their migration histories were created independently and are not identical:

- Staging records versions 1–15.
- Production records versions 1–13; its older migration numbering differs from staging.
- Both schemas now have the same user-defined objects after migrations 16–18.

Do not fabricate missing historical migration records or execute an inferred baseline against a live database. The complete DDL reference snapshot is in `schema/current-d1-schema.sql`. It is a review/recovery reference, not an executable migration.

## Change procedure

1. Add a new numbered SQL file; never edit an already-applied migration.
2. Apply to staging first.
3. Verify table/index/trigger definitions and run staging acceptance tests.
4. Apply the same migration to production only after staging passes.
5. Record the applied version and runtime evidence in `docs/STATUS.md`.

Production and staging are separate databases. Never copy credentials, sessions, bootstrap tokens, or user data between them.
