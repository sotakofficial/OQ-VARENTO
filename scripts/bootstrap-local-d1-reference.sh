#!/bin/sh
set -eu

DB_NAME="oq-varento-staging"
CONFIG="wrangler.staging.toml"
SNAPSHOT="schema/current-d1-schema.sql"
PERSIST_DIR=".wrangler/local-d1-reference"

if [ ! -f "$SNAPSHOT" ]; then
  echo "ERROR: missing reference schema snapshot: $SNAPSHOT" >&2
  exit 1
fi

# This is deliberately NOT a historical baseline for migrations 0001-0016.
# The reference snapshot already contains the post-0016 auth_sessions shape
# (tenant_id and its tenant/user index). Never run migration 0016 against it.
# This bootstrap is restricted to the disposable local D1 used by CI.
echo "WARNING: LOCAL REFERENCE BOOTSTRAP ONLY."
echo "schema/current-d1-schema.sql is a schema snapshot, not historical migrations 0001-0015 and not a baseline for replaying migration 0016."
echo "It is applied only to an isolated local D1. No remote, Staging, or Production database is targeted."
echo "The snapshot contains some later DDL; numbered migrations 0017-0032 are then applied in order to complete the local test schema."

# Give this disposable test database its own persistence directory and start clean.
rm -rf "$PERSIST_DIR"
mkdir -p "$PERSIST_DIR"

npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --file "$SNAPSHOT" --yes

apply_local_migration() {
  migration="$1"
  if [ ! -f "$migration" ]; then
    echo "ERROR: expected local migration is missing: $migration" >&2
    exit 1
  fi
  echo "Applying local post-snapshot migration: $migration"
  npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --file "$migration" --yes
}

for migration in \
  migrations/0017_*.sql \
  migrations/0018_*.sql \
  migrations/0019_*.sql \
  migrations/0020_*.sql \
  migrations/0021_*.sql \
  migrations/0022_*.sql \
  migrations/0023_*.sql \
  migrations/0024_*.sql \
  migrations/0025_*.sql \
  migrations/0026_*.sql \
  migrations/0027_*.sql \
  migrations/0028_*.sql \
  migrations/0029_*.sql \
  migrations/0030_*.sql \
  migrations/0031_*.sql \
  migrations/0032_*.sql
do
  apply_local_migration "$migration"
done

echo "Verifying required local D1 tables after reference bootstrap and additive migrations."
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('auth_sessions','tenants','agent_runtime_controls','agent_jobs','agent_job_events','owner_mfa_credentials','global_kill_state','repository_signed_approvals') ORDER BY name;"
