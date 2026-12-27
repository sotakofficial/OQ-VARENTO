#!/bin/sh
set -eu

DB_NAME="oq-varento-staging"
CONFIG="wrangler.staging.toml"
SNAPSHOT="schema/staging-reference-0031.sql"
VALIDATOR="scripts/validate-d1-reference-snapshot.mjs"
PERSIST_DIR=".wrangler/local-d1-reference"
MIGRATION_0032="migrations/0032_p0_runtime_schema_compatibility_and_kill_state.sql"

if [ ! -f "$SNAPSHOT" ]; then
  echo "ERROR: missing Staging reference schema snapshot: $SNAPSHOT" >&2
  exit 1
fi
if [ ! -f "$VALIDATOR" ]; then
  echo "ERROR: missing D1 reference snapshot validator: $VALIDATOR" >&2
  exit 1
fi
node "$VALIDATOR" "$SNAPSHOT"

# This snapshot was extracted from live Staging at migration 0031.
# It is a schema reference only, NOT historical migration SQL 0001-0015.
# Never target remote, Staging, or Production from this script.
echo "WARNING: LOCAL D1 REFERENCE BOOTSTRAP ONLY."
echo "Using clean schema extracted from oq-varento-staging at schema_migrations version 0031 (p0_security_closure)."
echo "Snapshot excludes Cloudflare _cf_* and SQLite sqlite_* system objects and contains no PRAGMA/unsupported top-level SQL."
echo "This snapshot is not historical migration SQL for 0001-0015 and does not recreate their migration history."
echo "Migration 0016 is deliberately never run. Migrations 0017-0031 are already represented by this reference schema and will NOT be replayed."
echo "Only migration 0032 is applied locally because Staging records 0031 and does not record 0032."
echo "No remote, Staging, or Production database is targeted."

# Disposable local-only D1 persistence. Never use --remote.
rm -rf "$PERSIST_DIR"
mkdir -p "$PERSIST_DIR"

echo "Importing clean reference snapshot into isolated local D1."
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --file "$SNAPSHOT" --yes

# Prove the reference objects are present before attempting migration 0032.
REFERENCE_CHECK="$(npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "SELECT CASE WHEN (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND substr(lower(name),1,7)!='sqlite_' AND substr(lower(name),1,4)!='_cf_')=99 AND (SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND substr(lower(name),1,7)!='sqlite_' AND substr(lower(name),1,4)!='_cf_')=76 AND (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND substr(lower(name),1,7)!='sqlite_' AND substr(lower(name),1,4)!='_cf_')=116 THEN 'REFERENCE_IMPORT_OK' ELSE 'REFERENCE_IMPORT_FAILED' END AS result, (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND substr(lower(name),1,7)!='sqlite_' AND substr(lower(name),1,4)!='_cf_') AS user_tables, (SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND substr(lower(name),1,7)!='sqlite_' AND substr(lower(name),1,4)!='_cf_') AS user_indexes, (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND substr(lower(name),1,7)!='sqlite_' AND substr(lower(name),1,4)!='_cf_') AS user_triggers, (SELECT COUNT(*) FROM sqlite_master WHERE substr(lower(name),1,4)='_cf_') AS runtime_cf_objects;" --yes)"
printf '%s\n' "$REFERENCE_CHECK"
printf '%s' "$REFERENCE_CHECK" | grep -q "REFERENCE_IMPORT_OK" || {
  echo "ERROR: clean Staging reference snapshot import verification failed." >&2
  exit 1
}
echo "Verified local reference import: 99 user tables, 76 indexes, 116 triggers. Runtime-owned _cf_* objects, if any, are reported separately and are not treated as imported snapshot objects; the committed snapshot validator rejects any _cf_ or sqlite_ object definition."

# Record the verified reference point, not a fabricated historical baseline.
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "INSERT OR IGNORE INTO schema_migrations(version,name) VALUES (31,'p0_security_closure');" --yes

if [ ! -f "$MIGRATION_0032" ]; then
  echo "ERROR: expected post-reference migration is missing: $MIGRATION_0032" >&2
  exit 1
fi

# The historical Staging 0031 reference predates project_id on employee memories.
# Add the columns only when absent, before migration 0032 installs the triple-scope triggers.
for table in employee_memories employee_memory_events; do
  scope_check="$(npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "SELECT CASE WHEN EXISTS(SELECT 1 FROM pragma_table_info('$table') WHERE name='project_id') THEN 'PROJECT_SCOPE_PRESENT' ELSE 'PROJECT_SCOPE_MISSING' END AS status;" --yes)"
  if printf '%s' "$scope_check" | grep -q "PROJECT_SCOPE_MISSING"; then
    echo "Adding missing local-only project_id column to $table before migration 0032."
    npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "ALTER TABLE $table ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT;" --yes
  fi
done

echo "Applying the only migration newer than the Staging reference: $MIGRATION_0032"
npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --file "$MIGRATION_0032" --yes

# Require the actual version-32 row and the objects/data introduced by 0032.
MIGRATION_CHECK="$(npx wrangler d1 execute "$DB_NAME" --local --persist-to "$PERSIST_DIR" --config "$CONFIG" --command "SELECT CASE WHEN EXISTS(SELECT 1 FROM schema_migrations WHERE version=32 AND name='p0_runtime_schema_compatibility_and_kill_state') AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='owner_step_up_challenges') AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='global_kill_state') AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_owner_step_up_challenges_expiry') AND EXISTS(SELECT 1 FROM global_kill_state WHERE id=1) AND EXISTS(SELECT 1 FROM system_settings WHERE key='billing_policy' AND json_valid(value_json)) THEN 'BOOTSTRAP_0032_OK' ELSE 'BOOTSTRAP_0032_FAILED' END AS result;" --yes)"
printf '%s\n' "$MIGRATION_CHECK"
printf '%s' "$MIGRATION_CHECK" | grep -q "BOOTSTRAP_0032_OK" || {
  echo "ERROR: migration 0032 was not verified in local D1; refusing to start core-api." >&2
  exit 1
}
echo "SUCCESS: migration 0032 is applied and schema_migrations version 32 is present."

echo "D1 bootstrap verification complete. Only now may Wrangler start and Docker health-check core-api."
