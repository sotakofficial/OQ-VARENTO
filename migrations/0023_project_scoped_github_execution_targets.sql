-- Project-scoped GitHub execution targets. Tokens remain Worker secrets, never D1 values.
CREATE TABLE IF NOT EXISTS project_repository_connections (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 repository_owner TEXT NOT NULL CHECK(length(repository_owner) BETWEEN 1 AND 100),
 repository_name TEXT NOT NULL CHECK(length(repository_name) BETWEEN 1 AND 100),
 base_branch TEXT NOT NULL DEFAULT 'main' CHECK(length(base_branch) BETWEEN 1 AND 100),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id,project_id),
 UNIQUE(tenant_id,repository_owner,repository_name)
);
CREATE INDEX IF NOT EXISTS idx_project_repository_connections_enabled
 ON project_repository_connections(tenant_id,enabled,project_id);
CREATE TRIGGER IF NOT EXISTS trg_project_repository_connections_scope_insert
BEFORE INSERT ON project_repository_connections
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
  THEN RAISE(ABORT,'repository_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by
 ) THEN RAISE(ABORT,'repository_creator_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_project_repository_connections_scope_update
BEFORE UPDATE ON project_repository_connections
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
  THEN RAISE(ABORT,'repository_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by
 ) THEN RAISE(ABORT,'repository_creator_tenant_mismatch') END;
END;
INSERT INTO schema_migrations(version,name)
SELECT 23,'project_scoped_github_execution_targets'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=23);
