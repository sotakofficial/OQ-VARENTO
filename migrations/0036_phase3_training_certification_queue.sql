-- OQ VARENTO Phase 3: tenant-isolated sandbox training queue and certification gates.
-- Additive only. Does not modify migrations 0020/0032/0033/0034 or production configuration.
CREATE TABLE IF NOT EXISTS tenant_training_queue (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  sector_key TEXT NOT NULL CHECK(sector_key IN (
    'strategy_governance','project_risk','people_teams','finance_audit','procurement_supply',
    'operations_quality','marketing_growth_ads','content_channels','sales_negotiation',
    'customer_reputation','software_cloud','cybersecurity_privacy','data_analytics','legal_ip',
    'research_verification','independent_audit','uncertainty_crisis','behavioral_economics',
    'localization_language','experimentation_ab','ai_eval_redteam','design_ui_ux',
    'knowledge_management','ethics_sustainability','innovation_radar'
  )),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','IN_GATE','CERTIFIED','RETRY')),
  source_ref TEXT,
  source_status TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK(source_status IN ('VERIFIED','UNVERIFIED')),
  reviewer_one_result TEXT NOT NULL DEFAULT 'PENDING' CHECK(reviewer_one_result IN ('PENDING','PASS','FAIL')),
  reviewer_two_result TEXT NOT NULL DEFAULT 'PENDING' CHECK(reviewer_two_result IN ('PENDING','PASS','FAIL')),
  adversarial_review_result TEXT NOT NULL DEFAULT 'PENDING' CHECK(adversarial_review_result IN ('PENDING','PASS','FAIL')),
  intentional_error_suite_passed INTEGER NOT NULL DEFAULT 0 CHECK(intentional_error_suite_passed IN (0,1)),
  last_reason_code TEXT,
  development_ref TEXT,
  certification_expires_at TEXT,
  sandbox_only INTEGER NOT NULL DEFAULT 1 CHECK(sandbox_only=1),
  source_access TEXT NOT NULL DEFAULT 'READ_ONLY' CHECK(source_access='READ_ONLY'),
  network_fetch_enabled INTEGER NOT NULL DEFAULT 0 CHECK(network_fetch_enabled=0),
  external_side_effects TEXT NOT NULL DEFAULT 'HOLD' CHECK(external_side_effects='HOLD'),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  CHECK(source_ref IS NULL OR (length(source_ref)<=2048 AND source_ref LIKE 'https://%')),
  CHECK(development_ref IS NULL OR (length(development_ref)<=2048 AND development_ref LIKE 'https://%')),
  CHECK(status<>'CERTIFIED' OR (
    source_status='VERIFIED' AND reviewer_one_result='PASS' AND reviewer_two_result='PASS'
    AND adversarial_review_result='PASS' AND intentional_error_suite_passed=1
    AND certification_expires_at IS NOT NULL AND certification_expires_at>updated_at
  ))
);
CREATE INDEX IF NOT EXISTS idx_training_queue_tenant_state
  ON tenant_training_queue(tenant_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_training_queue_certification_expiry
  ON tenant_training_queue(tenant_id,certification_expires_at)
  WHERE status='CERTIFIED' AND certification_expires_at IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS trg_training_queue_transition_guard
BEFORE UPDATE OF status ON tenant_training_queue
WHEN OLD.status<>NEW.status
BEGIN
  SELECT CASE WHEN NOT (
    (OLD.status='DRAFT' AND NEW.status='IN_GATE') OR
    (OLD.status='IN_GATE' AND NEW.status IN ('CERTIFIED','RETRY')) OR
    (OLD.status='RETRY' AND NEW.status='DRAFT') OR
    (OLD.status='CERTIFIED' AND NEW.status='RETRY' AND ((NEW.last_reason_code='CERTIFICATION_EXPIRED' AND OLD.certification_expires_at<=NEW.updated_at) OR (NEW.last_reason_code='NEW_DEVELOPMENT_DETECTED' AND NEW.development_ref IS NOT NULL)))
  ) THEN RAISE(ABORT,'training_gate_transition_invalid') END;
  SELECT CASE WHEN NEW.status='RETRY' AND (NEW.last_reason_code IS NULL OR length(NEW.last_reason_code)<2 OR length(NEW.last_reason_code)>80 OR NEW.last_reason_code GLOB '*[^A-Z0-9_:-]*')
    THEN RAISE(ABORT,'training_retry_reason_required') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_training_queue_certification_gate
BEFORE UPDATE OF status ON tenant_training_queue
WHEN NEW.status='CERTIFIED'
BEGIN
  SELECT CASE WHEN NEW.source_status<>'VERIFIED' OR NEW.reviewer_one_result<>'PASS'
    OR NEW.reviewer_two_result<>'PASS' OR NEW.adversarial_review_result<>'PASS'
    OR NEW.intentional_error_suite_passed<>1 OR NEW.certification_expires_at IS NULL
    THEN RAISE(ABORT,'training_certification_gate_failed') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_training_queue_tenant_membership_insert
BEFORE INSERT ON tenant_training_queue
BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenants WHERE id=NEW.tenant_id)
    THEN RAISE(ABORT,'training_queue_tenant_missing') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_training_queue_tenant_immutable
BEFORE UPDATE OF tenant_id,id ON tenant_training_queue
WHEN NEW.tenant_id<>OLD.tenant_id OR NEW.id<>OLD.id
BEGIN SELECT RAISE(ABORT,'training_queue_identity_immutable'); END;

-- Append-only metadata audit. No source content, credentials, prompts, or secret values are recorded.
CREATE TRIGGER IF NOT EXISTS trg_training_queue_audit_transition
AFTER UPDATE OF status ON tenant_training_queue
WHEN OLD.status<>NEW.status
BEGIN
  INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at)
  VALUES(lower(hex(randomblob(16))),NEW.tenant_id,NULL,'training_gate_transition','training_queue',NEW.id,
    json_object('from',OLD.status,'to',NEW.status,'reason_code',NEW.last_reason_code),NEW.updated_at);
END;

CREATE TRIGGER IF NOT EXISTS trg_training_queue_audit_insert
AFTER INSERT ON tenant_training_queue
BEGIN
  INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at)
  VALUES(lower(hex(randomblob(16))),NEW.tenant_id,NULL,'training_queue_created','training_queue',NEW.id,
    json_object('sector_key',NEW.sector_key,'source_status',NEW.source_status,'source_access','READ_ONLY'),NEW.created_at);
END;

INSERT INTO schema_migrations(version,name)
SELECT 36,'phase3_training_certification_queue'
WHERE NOT EXISTS(SELECT 1 FROM schema_migrations WHERE version=36);
