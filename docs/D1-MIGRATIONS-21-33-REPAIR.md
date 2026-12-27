# D1 migrations 21–33 repair review and isolated dry-run

**Status:** review branch only. No D1 migration was applied to Production or Staging from this branch. No Worker was deployed.

## Changes in this branch

- Migration 0024 now records version 24 with `INSERT OR IGNORE`.
- Migration 0025 no longer contains a non-repeatable `ALTER TABLE`. The `approvals.consumed_at` column is conditionally prepared by `scripts/d1_migration_preflight.py`; the migration file creates its index and records version 25 idempotently.
- Migration 0028 uses `INSERT OR IGNORE` for its ledger record.
- Migration 0029 adds nullable `project_id` foreign keys to `employee_memories` and `employee_memory_events`, plus tenant/project/employee lookup indexes.
- Migration 0030 no longer adds `billing_kill_lock_enabled` or `billing_lock_reason` to `agent_runtime_controls`.
- Migration 0032 removes its `billing_policy` upsert and the duplicate second definition of the `trg_employee_memory_record_scope_*` pair. The remaining triggers enforce the same tenant/project/employee assignment relationship for both INSERT and UPDATE.
- Migration 0033 now records version 33 idempotently.
- The local Staging-reference bootstrap conditionally adds missing memory `project_id` columns before applying 0032. It uses Wrangler `--local` only.

## Memory-scope preflight

For legacy installations where 0029 was already applied before the `project_id` columns were added:

1. Add `project_id` only if absent.
2. Backfill a memory's project only when the employee has exactly one non-cancelled project assignment in that tenant.
3. Backfill an event from its linked memory first; otherwise use the same unique-assignment rule.
4. Abort if any memory or event remains without a determinable project. Do not guess or silently assign a project.
5. Run the 0032 INSERT/UPDATE tenant/project/employee tests and `PRAGMA foreign_key_check` before proceeding.

The helper is intentionally local-SQLite-only. It has no Cloudflare API, network, Wrangler-remote, or Production mode.

## Billing isolation

- Migration 0030 no longer adds billing columns.
- Migration 0032 no longer reads or writes `system_settings.billing_policy`.
- The dry-run asserts that the existing free-only policy remains byte-for-byte semantically unchanged and that the two billing columns are not introduced on a clean state-20 schema.
- Staging may still contain the two columns from its earlier application of the previous 0030. This branch does not drop or modify them; do not replay 0030 on that Staging database.

## State-20 fixture and test scope

`tests/fixtures/production-state20-schema-only.sql` was extracted from Production using read-only `sqlite_master` and `schema_migrations` queries. It contains:

- 134 schema objects (tables, indexes, triggers and views).
- The exact 18 recorded migration ledger entries: versions 1–13 and 16–20.
- No Production rows, credentials, auth sessions, tokens, or business data.

`tests/schema_migrations_21_33_state20_test.py` restores that schema-only fixture into an in-memory SQLite database, adds synthetic tenant/project/employee rows, and runs migrations 21–33. It verifies:

- all expected ledger entries 21–33 are recorded without fabricating versions 14 or 15;
- 0025 can be safely repeated after the conditional column preflight;
- memory INSERT and UPDATE reject tenant/project/employee mismatches;
- legacy memory backfill succeeds only when unambiguous and otherwise fails closed;
- `PRAGMA foreign_key_check` is clean;
- billing policy and billing schema remain unchanged.

**Important limitation:** this is a schema-restored, synthetic-data dry-run, not a full data-restored copy of Production. Cloudflare's D1 export operation requires D1 Write permission and locks the database while the export runs. Because the instruction for this work was not to touch Production D1, no export/backup operation was initiated. A full data-restored clone requires a separately approved backup/export and restore into an isolated database.

## Production release gate

Do not apply migrations 21–33 to Production from this branch. Before any future Production rollout:

- obtain and verify a full encrypted backup with a tested restore;
- compare the live schema and ledger to this fixture and resolve any drift;
- run the full-data clone dry-run, including data backfill ambiguity checks;
- run Staging acceptance tests;
- review the exact migration SQL and CI evidence;
- obtain explicit owner approval for the Production migration window.

No Production deployment, billing change, `wrangler.production.toml` edit, or Production D1 write is part of this branch.