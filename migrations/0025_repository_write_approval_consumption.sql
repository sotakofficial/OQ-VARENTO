-- One-time consumption marker for task-scoped repository-write approvals.
-- The local/deployment runner conditionally adds consumed_at after PRAGMA table_info.
-- Keeping ALTER TABLE out of this file makes the indexed/ledger portion safely repeatable.
CREATE INDEX IF NOT EXISTS idx_approvals_repository_write_pending ON approvals(tenant_id,action_type,resource_type,resource_id,status,consumed_at);

INSERT OR IGNORE INTO schema_migrations(version,name)
VALUES(25,'repository_write_approval_consumption');
