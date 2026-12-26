#!/bin/sh
set -eu

DB_NAME="oq-varento-staging"
CONFIG="wrangler.staging.toml"
SNAPSHOT="schema/staging-reference-0031.sql"
PERSIST_DIR=".wrangler/local-d1-reference"
MIGRATION_0032="migrations/0032_p0_runtime_schema_compatibility_and_kill_state.sql"

if [ ! -f "$SNAPSHOT" ]; then
  echo "ERROR: missing Staging reference schema snapshot: $SNAPSHOT" >&2
  exit 1
fi

if grep -n 'TRUNCATED' "$SNAPSHOT"; then
  echo "ERROR: reference schema contains a TRUNCATED marker; refusing local bootstrap." >&2
  exit 1
fi

# This snapshot was extracted from the live Staging D1 schema at migration 0031.
# It is a schema reference only, NOT the historical migration chain 0001-0015.
# It is never used against remote, Staging, or Production databases.
echo "WARNING: LOCAL D1 REFERENCE BOOTSTRAP ONLY."
echo "Using schema extracted from oq-varento-staging at schema_migrations version 0031 (p0_security_closure)."
echo "This snapshot is not historical migration SQL for 0001-0015 and does not recreate their migration history."
echo "Migration 0016 is deliberately never run. Migrations 0017-0031 are already represented by this reference schema and will NOT be replayed."
echo "Only migration 0032 is applied locally because Staging records 0031 and does not record 0032."
echo "No remote, Staging, or Production database is targeted."

# Give this disposable test database its own persistence directory and start clean.
rm -rf "$PERSIST_DIR"
mkdir -p "$PERSIST_DIR"

npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --file "$SNAPSHOT" --yes

# Record the verified reference point, not a fabricated historical baseline.
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "INSERT OR IGNORE INTO schema_migrations(version,name) VALUES (31,'p0_security_closure');" --yes

if [ ! -f "$MIGRATION_0032" ]; then
  echo "ERROR: expected post-reference migration is missing: $MIGRATION_0032" >&2
  exit 1
fi

echo "Applying the only migration newer than the Staging reference: $MIGRATION_0032"
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --file "$MIGRATION_0032" --yes

echo "Verifying local reference point, migration 0032, and required D1 objects."
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "SELECT version,name FROM schema_migrations WHERE version IN (31,32) ORDER BY version;"
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('auth_sessions','tenants','agent_runtime_controls','agent_jobs','agent_job_events','owner_mfa_credentials','global_kill_state','owner_step_up_challenges','repository_signed_approvals','system_settings') ORDER BY name;"
