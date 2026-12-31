# OQ VARENTO — Full D1 backup, isolated restore and Migration 0032 verification

**Preparation only.** These are operator commands for a separately approved run. No export, backup, restore, D1 write, migration or deployment is performed by this document.

## Source identity and isolation rule

- Source Staging: `oq-varento-staging`
- Source database ID: `18e957dd-af51-4500-a2e0-e7c6571abc7b`
- Previously observed ledger head: `0031`
- **This ID is the live source, not an isolated restore target. Never restore over it.**
- Restore only into a newly created disposable D1 database with a different ID. Keep Workers, scheduled jobs and dispatch consumers disconnected.

## 0. Approval and preflight

Run from an authenticated operator workstation with the intended Cloudflare account selected. Record owner approval/ticket, operator, UTC time, Wrangler version, account ID and source identity.

```bash
set -euo pipefail
umask 077
export SOURCE_DB='oq-varento-staging'
export SOURCE_DB_ID='18e957dd-af51-4500-a2e0-e7c6571abc7b'
export BACKUP_DIR="$PWD/oq-varento-d1-backup-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -m 700 "$BACKUP_DIR"
wrangler --version
wrangler d1 list
```

Stop unless the account inventory confirms the exact source name and ID. Do not issue `wrangler d1 execute` against the source in this rehearsal.

## 1. Full export and encrypted backup (NOT RUN)

Schedule an approved maintenance window; D1 export may temporarily affect source availability. Keep plaintext out of Git, CI and chat.

```bash
set -euo pipefail
wrangler d1 export "$SOURCE_DB" --remote --output="$BACKUP_DIR/source.sql"
test -s "$BACKUP_DIR/source.sql"
sha256sum "$BACKUP_DIR/source.sql" | tee "$BACKUP_DIR/source.sql.sha256"
stat --printf='%s bytes\n' "$BACKUP_DIR/source.sql" | tee "$BACKUP_DIR/source.sql.size"
# Use an organization-managed recovery key; never place the passphrase in shell history.
gpg --symmetric --cipher-algo AES256 --output "$BACKUP_DIR/source.sql.gpg" "$BACKUP_DIR/source.sql"
gpg --decrypt --output "$BACKUP_DIR/verify.sql" "$BACKUP_DIR/source.sql.gpg"
cmp "$BACKUP_DIR/source.sql" "$BACKUP_DIR/verify.sql"
rm -f "$BACKUP_DIR/verify.sql"
```

Record export timestamp, D1 bookmark before/after, artifact SHA-256, byte size, Wrangler version and recovery-key reference (not the key). Retain encrypted artifact and evidence in the approved recovery vault.

Capture read-only pre/post manifests: full `schema_migrations`; `sqlite_master` tables/indexes/triggers/views; `PRAGMA table_info`, `foreign_key_list`, `foreign_key_check`; table and per-tenant counts; global/tenant kill-switch state. Do not log sensitive rows, tokens or secrets.

## 2. Provision isolated restore target (NOT RUN)

Create a new disposable D1 database. The ID must differ from `$SOURCE_DB_ID`.

```bash
set -euo pipefail
export RESTORE_DB="oq-varento-staging-restore-$(date -u +%Y%m%d)"
wrangler d1 create "$RESTORE_DB"
wrangler d1 list
# Set this from the returned database inventory; do not guess it.
export RESTORE_DB_ID='REPLACE_WITH_NEW_D1_ID'
test "$RESTORE_DB_ID" != "$SOURCE_DB_ID"
```

Stop if the target is not positively identified as disposable and isolated.

## 3. Restore to disposable target only (NOT RUN)

```bash
set -euo pipefail
gpg --decrypt --output "$BACKUP_DIR/restore.sql" "$BACKUP_DIR/source.sql.gpg"
sha256sum --check "$BACKUP_DIR/source.sql.sha256"
wrangler d1 execute "$RESTORE_DB" --remote --file="$BACKUP_DIR/restore.sql"
```

The destination is the newly provisioned `$RESTORE_DB`, never the source Staging database and never Production. Keep app Workers, queues, cron and outbound integrations disconnected.

## 4. Restore equivalence and tenant-isolation gates

Compare source manifest and isolated target: migration ledger/order; tables/columns; indexes and trigger SQL; views; foreign-key definitions and checks; row counts and per-tenant counts; kill-switch state. Stop at any mismatch; never insert ledger rows manually to conceal drift.

Use synthetic tenant-A/tenant-B identities. Prove cross-tenant reads and INSERT/UPDATE attempts fail closed. Retain test output without credentials or sensitive row values.

## 5. Migration 0032 local trigger tests (no D1 connection)

```bash
python3 -m unittest -v tests/schema_migration_0032_test.py
```

Required coverage:
- old `trg_repository_signed_approval_nonce_insert` removed before after-insert nonce generation;
- `trg_repository_signed_approval_immutable_binding` and `idx_repository_signed_approval_nonce` reconciled by explicit DROP/recreate;
- default/short nonce replaced with 48 hex characters and uniqueness scoped by tenant;
- commit SHA accepts 40 or 64 hex characters only;
- consumed approval binding cannot change;
- only EdDSA/RS256/ES256 accepted; HS256 INSERT and UPDATE rejected;
- global kill OR tenant kill blocks transition to `running`; flags remain independent;
- append-only audit and tenant/project/employee scope tests pass.

## 6. Isolated migration rehearsal

After backup verification and separate approval, rehearse 0032, then 0033, 0034 and 0035 in order on the disposable target only. Stop at first mismatch or failed trigger. Preserve 0020's `UNIQUE(tenant_id,task_id)`; do not duplicate it. Do not alter 0034's `idempotency_key` or scope contract.

**This runbook authorizes no migration on source Staging.** Export, isolated restore, isolated migration rehearsal, source-Staging migration and deployment each require separate explicit approval. No Production operation is covered.
