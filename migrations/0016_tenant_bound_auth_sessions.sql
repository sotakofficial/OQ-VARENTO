-- Bind every authenticated session to exactly one tenant.
-- Existing sessions are revoked rather than assigned to an arbitrary membership.
ALTER TABLE auth_sessions ADD COLUMN tenant_id TEXT REFERENCES tenants(id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_tenant_user ON auth_sessions(tenant_id, user_id);
UPDATE auth_sessions
SET revoked_at = COALESCE(revoked_at, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
WHERE tenant_id IS NULL;
INSERT INTO schema_migrations(version, name)
VALUES (16, 'tenant_bound_auth_sessions');
