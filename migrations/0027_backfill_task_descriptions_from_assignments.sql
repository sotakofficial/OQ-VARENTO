-- Backfill legacy task descriptions from the manager-approved assignment instructions.
-- Preserve any non-empty task description and never cross tenant boundaries.
UPDATE tasks
SET description=(
  SELECT ma.instructions
  FROM manager_assignments ma
  WHERE ma.task_id=tasks.id
    AND ma.tenant_id=tasks.tenant_id
    AND ma.project_id=tasks.project_id
    AND length(trim(ma.instructions))>=10
  ORDER BY ma.created_at DESC
  LIMIT 1
)
WHERE (description IS NULL OR trim(description)='')
  AND EXISTS (
    SELECT 1
    FROM manager_assignments ma
    WHERE ma.task_id=tasks.id
      AND ma.tenant_id=tasks.tenant_id
      AND ma.project_id=tasks.project_id
      AND length(trim(ma.instructions))>=10
  );

INSERT INTO schema_migrations(version,name)
SELECT 27,'backfill_task_descriptions_from_manager_assignments'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=27);
