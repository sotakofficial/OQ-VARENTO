-- Owner-issued operating directives. Active directives are injected into every manager/agent task context.
CREATE TABLE IF NOT EXISTS owner_directives (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  directive_text TEXT NOT NULL CHECK(length(directive_text) BETWEEN 5 AND 4000),
  scope TEXT NOT NULL DEFAULT 'all_staff' CHECK(scope IN ('all_staff','all_managers','all_agents')),
  priority INTEGER NOT NULL DEFAULT 100 CHECK(priority BETWEEN 1 AND 1000),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  revoked_at TEXT,
  revoked_by TEXT REFERENCES users(id),
  UNIQUE(id,tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_owner_directives_active
  ON owner_directives(tenant_id,status,priority,created_at);
CREATE TRIGGER IF NOT EXISTS trg_owner_directive_creator_scope
BEFORE INSERT ON owner_directives
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships m
    WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.created_by
      AND m.status='active' AND m.role IN ('owner','admin')
  ) THEN RAISE(ABORT,'owner_directive_creator_scope_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_owner_directive_revoker_scope
BEFORE UPDATE OF status,revoked_by ON owner_directives
WHEN NEW.status='revoked'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships m
    WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.revoked_by
      AND m.status='active' AND m.role IN ('owner','admin')
  ) THEN RAISE(ABORT,'owner_directive_revoker_scope_mismatch') END;
END;
INSERT INTO schema_migrations(version,name)
SELECT 22,'owner_directives_for_managers_and_agents'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=22);
