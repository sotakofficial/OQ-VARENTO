-- One-time consumption marker for task-scoped repository-write approvals.
ALTER TABLE approvals ADD COLUMN consumed_at TEXT;
CREATE INDEX IF NOT EXISTS idx_approvals_repository_write_pending ON approvals(tenant_id,action_type,resource_type,resource_id,status,consumed_at);
