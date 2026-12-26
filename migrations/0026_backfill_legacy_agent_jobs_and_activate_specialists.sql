-- Repair legacy queued tasks that predate durable agent_jobs and activate specialist workforce roles.
-- Directors remain separate from employee agents. Paused/error agents are never reactivated.
UPDATE agents
SET status='active'
WHERE status='planned'
  AND role IN (
    'software_engineering','quality_assurance','security_engineering',
    'data_engineering','content_production','research','trend_analyst',
    'finance_operations','operations'
  );

INSERT OR IGNORE INTO agent_jobs(id,tenant_id,task_id,status,priority,created_at,updated_at)
SELECT lower(hex(randomblob(16))),t.tenant_id,t.id,'queued',t.priority,t.created_at,t.updated_at
FROM tasks t
WHERE t.status IN ('queued','pending')
  AND NOT EXISTS (
    SELECT 1 FROM agent_jobs j
    WHERE j.tenant_id=t.tenant_id AND j.task_id=t.id
  );

INSERT INTO agent_job_events(id,tenant_id,job_id,event_type,payload_json)
SELECT lower(hex(randomblob(16))),j.tenant_id,j.id,'queue_recovered',
       json_object('reason','migration_0026_backfilled_legacy_queued_task')
FROM agent_jobs j
WHERE j.status='queued'
  AND NOT EXISTS (
    SELECT 1 FROM agent_job_events e
    WHERE e.tenant_id=j.tenant_id AND e.job_id=j.id
  );

INSERT INTO schema_migrations(version,name)
SELECT 26,'backfill_legacy_agent_jobs_and_activate_specialists'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=26);
