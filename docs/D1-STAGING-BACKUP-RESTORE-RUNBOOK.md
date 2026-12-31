# OQ VARENTO — Staging D1 backup and isolated restore runbook

**Status:** preparation only. No export, backup, restore, D1 write, migration, or deployment was run while preparing this document.

## Immutable source target

- Staging database: `oq-varento-staging`
- Database ID: `18e957dd-af51-4500-a2e0-e7c6571abc7b`
- Observed migration ledger head: `0031`
- This runbook covers a future, separately approved backup and isolated restore rehearsal.
- Never restore into the source Staging database. Use a separately provisioned, disposable D1 database.

## Pre-export evidence

Record before requesting export:

1. UTC start time, operator, approval/ticket reference, account ID, database name and immutable database ID.
2. Full `schema_migrations` ledger and `sqlite_master` inventory (tables, indexes, triggers and views).
3. `PRAGMA table_info`, `PRAGMA foreign_key_list`, indexes and triggers for every relevant table.
4. D1 bookmark before export and latest available bookmark after export.
5. Per-table row counts and per-tenant counts. Never put raw sensitive rows, secrets, credentials or tokens in logs.

## Full backup procedure — NOT EXECUTED

1. Obtain explicit owner approval for a full D1 export. Cloudflare D1 export may lock the source database while it runs; schedule an approved maintenance window and ensure no concurrent schema rollout is active.
2. On an authenticated operator workstation, use the Cloudflare-supported D1 export workflow for `oq-varento-staging`. Confirm the account and database ID immediately before starting; do not rely on the database name alone.
3. Encrypt the export artifact at rest using an organization-controlled recovery key. Never commit the artifact or key to GitHub, CI, chat, or this repository.
4. Record artifact SHA-256, byte size, export completion time, D1 bookmark, tool version and key reference (not the key).
5. Verify the artifact can be decrypted by the authorized recovery operator and that the export contains the complete schema and data. A successful export command alone is not proof of a recoverable backup.

## Isolated restore rehearsal — NOT EXECUTED

1. Provision a new disposable D1 database with a distinct name and ID. Confirm it is neither Production nor `oq-varento-staging`.
2. Restore the verified export into that isolated target only. Keep application Workers, scheduled jobs and dispatch consumers disconnected from the target.
3. Compare the restored target with the pre-export manifest:
   - migration ledger rows and maximum version;
   - all tables, columns, indexes, triggers and views;
   - foreign-key definitions and `PRAGMA foreign_key_check`;
   - row counts and per-tenant counts;
   - global and tenant kill-switch state.
4. Run negative tenant-isolation tests using synthetic identities from two distinct tenants. Verify cross-tenant reads and INSERT/UPDATE paths fail closed. Do not use live credentials or production secrets.
5. Run the migration dry-run sequence on the isolated target in order: 0032, 0033, 0034, 0035. Stop at the first mismatch. Do not execute the sequence against source Staging during this rehearsal.
6. After 0034 is present in the isolated target, verify tenant-scoped idempotency uniqueness and reservation invariants. Preserve the existing `UNIQUE(tenant_id,task_id)` from 0020; do not add a duplicate.
7. Capture test output, schema diff, restore artifact hash and reviewer sign-off. Destroy the disposable target only after evidence retention is complete.

## Migration gates

- 0032 requires the asymmetric-only JWT allowlist, collision-safe approval trigger/index names, generated nonce length >=32, commit SHA length 40–64 hexadecimal, and explicit global kill-switch precedence.
- 0033 follows 0032 only after the ledger and physical schema match.
- 0034 follows 0033 only after tenant-isolation and idempotency checks pass.
- 0035 follows 0034 only after write-once birthdate and audit-event tests pass.
- Do not insert ledger rows manually to conceal missing migrations. Reconcile ledger history and physical schema first.
- Never alter Migration 0034's `idempotency_key` or scope contract.

## Release gate

This document authorizes no operation. Source-Staging export, isolated restore, migration rehearsal, source-Staging migration and deployment each require separate explicit approval. No Production operation is covered by this runbook.
