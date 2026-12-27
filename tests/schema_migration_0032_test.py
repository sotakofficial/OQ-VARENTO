#!/usr/bin/env python3
"""Compatibility tests for P0 migration 0032 against the already-deployed schema shape."""
from pathlib import Path
import json
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATION_32 = ROOT / "migrations" / "0032_p0_runtime_schema_compatibility_and_kill_state.sql"


class Migration0032Tests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
          CREATE TABLE tenants(id TEXT PRIMARY KEY);
          CREATE TABLE users(id TEXT PRIMARY KEY);
          CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL);
          CREATE TABLE system_settings(key TEXT PRIMARY KEY,value_json TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
          CREATE TABLE auth_trust_policies(
            id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, session_surface TEXT NOT NULL,
            issuer TEXT NOT NULL, audience TEXT NOT NULL, allowed_algorithms_json TEXT NOT NULL,
            max_token_age_seconds INTEGER NOT NULL DEFAULT 900,
            clock_skew_seconds INTEGER NOT NULL DEFAULT 60,
            enabled INTEGER NOT NULL DEFAULT 0,
            UNIQUE(tenant_id,session_surface)
          );
          CREATE TABLE repository_signed_approvals(
            id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, approval_id TEXT NOT NULL,
            project_id TEXT NOT NULL, employee_agent_id TEXT NOT NULL,
            repository_owner TEXT NOT NULL, repository_name TEXT NOT NULL, repo_url TEXT,
            branch_name TEXT NOT NULL, commit_sha TEXT NOT NULL,
            payload_sha256 TEXT NOT NULL, signature_b64 TEXT NOT NULL,
            signing_key_version TEXT NOT NULL, expires_at TEXT NOT NULL,
            consumed_at TEXT, nonce TEXT NOT NULL DEFAULT '', used_at TEXT
          );
          CREATE TABLE audit_logs(
            id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, actor_user_id TEXT NOT NULL,
            event_type TEXT NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT,
            details_json TEXT NOT NULL DEFAULT '{}'
          );
          CREATE TABLE projects(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE agents(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE manager_assignments(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,employee_agent_id TEXT,status TEXT NOT NULL);
          CREATE TABLE employee_memories(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT,employee_agent_id TEXT NOT NULL);
          CREATE TABLE employee_memory_events(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT,employee_agent_id TEXT,memory_id TEXT);
          CREATE TABLE project_workspaces(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL);
          CREATE TABLE project_environments(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL);
          CREATE TABLE project_repository_connections(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL);
          CREATE TABLE tasks(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT,agent_id TEXT);
          CREATE TABLE agent_runs(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,agent_id TEXT NOT NULL,task_id TEXT);
          CREATE TABLE agent_jobs(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,task_id TEXT NOT NULL);
          CREATE TABLE agent_job_events(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,job_id TEXT NOT NULL);
          INSERT INTO tenants VALUES('tenant-a'),('tenant-b');
          INSERT INTO users VALUES('owner-a');
          INSERT INTO projects VALUES('project-a','tenant-a'),('project-b','tenant-b');
          INSERT INTO agents VALUES('employee-a','tenant-a'),('employee-b','tenant-b');
          INSERT INTO manager_assignments VALUES('assignment-a','tenant-a','project-a','employee-a','queued');
          INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
            VALUES('trust-owner','tenant-a','owner','oq-owner-auth','oq-owner-apps','["EdDSA","RS256","ES256"]',1);
          INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
            VALUES('trust-user','tenant-a','personal','oq-user-auth','oq-user-apps','["EdDSA","RS256","ES256"]',1);
          -- Migration 0031 seeds legacy HS256-only rows for every tenant; 0032 must
          -- replace them with the asymmetric default rather than an empty policy.
          INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
            VALUES('legacy-owner','tenant-b','owner','oq-owner-auth','oq-owner-apps','["HS256"]',1);
          INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
            VALUES('legacy-user','tenant-b','personal','oq-user-auth','oq-user-apps','["HS256"]',1);
          INSERT INTO system_settings(key,value_json) VALUES('billing_policy','{"mode":"paid","paid_services_allowed":true,"automatic_upgrades_allowed":true}');
        """)
        self.db.executescript(MIGRATION_32.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def test_existing_auth_trust_policies_keep_asymmetric_algorithms_and_remove_hs256(self):
        rows = self.db.execute("SELECT session_surface,allowed_algorithms_json,enabled FROM auth_trust_policies ORDER BY session_surface").fetchall()
        self.assertEqual(len(rows), 4)
        self.assertEqual({surface for surface, _, _ in rows}, {"owner", "personal"})
        for surface, algorithms_json, enabled in rows:
            self.assertEqual(enabled, 1)
            self.assertEqual(json.loads(algorithms_json), ["EdDSA", "RS256", "ES256"])
            self.assertNotIn("HS256", json.loads(algorithms_json))

    def test_missing_runtime_tables_are_created_and_kill_state_defaults_off(self):
        self.assertEqual(self.db.execute("SELECT active FROM global_kill_state WHERE id=1").fetchone()[0], 0)
        names = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertIn("owner_step_up_challenges", names)

    def test_step_up_challenge_stores_only_hash_and_expiry_metadata(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info(owner_step_up_challenges)")}
        self.assertIn("challenge_hash", columns)
        self.assertIn("expires_at", columns)
        self.assertNotIn("challenge", columns)

    def test_existing_global_kill_state_is_never_reset_by_compatibility_migration(self):
        self.db.execute("UPDATE global_kill_state SET active=1,reason='incident' WHERE id=1")
        self.db.executescript(MIGRATION_32.read_text(encoding="utf-8"))
        self.assertEqual(self.db.execute("SELECT active,reason FROM global_kill_state WHERE id=1").fetchone(), (1, "incident"))

    def test_billing_policy_is_not_modified_by_runtime_migration(self):
        row = self.db.execute("SELECT value_json FROM system_settings WHERE key='billing_policy'").fetchone()
        self.assertEqual(
            json.loads(row[0]),
            {"mode": "paid", "paid_services_allowed": True, "automatic_upgrades_allowed": True},
        )

    def test_replay_and_audit_immutability_triggers_are_installed(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_nonce_and_full_commit_required"):
            self.db.execute("""INSERT INTO repository_signed_approvals
              (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at,nonce)
              VALUES ('sig1','tenant-a','approval-a','project-a','employee-a','owner','repo','main',?, ?, ?, 'v1','2099-01-01T00:00:00Z','short')""",
              ("a" * 40, "b" * 64, "A" * 44))
        self.db.execute("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,details_json) VALUES('log1','tenant-a','owner-a','test','system','{}')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "audit_logs_are_append_only"):
            self.db.execute("UPDATE audit_logs SET details_json='{}' WHERE id='log1'")

        self.db.execute("""INSERT INTO repository_signed_approvals
          (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,repo_url,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at,nonce,used_at,consumed_at)
          VALUES ('sig-used','tenant-a','approval-used','project-a','employee-a','owner','repo','https://github.com/owner/repo','main',?,'b' || printf('%063d',0),'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=','v1','2099-01-01T00:00:00Z','nonce-012345678901234567890123456789','2099-01-01T00:00:00Z','2099-01-01T00:00:00Z')""",
          ("a" * 40,))
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_binding_immutable_after_consumption"):
            self.db.execute("UPDATE repository_signed_approvals SET commit_sha=? WHERE id='sig-used'", ("c" * 40,))

    def test_migration_is_safe_to_apply_twice(self):
        sql = MIGRATION_32.read_text(encoding="utf-8")
        self.db.executescript(sql)
        self.db.executescript(sql)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM global_kill_state").fetchone()[0], 1)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM schema_migrations WHERE version=32").fetchone()[0], 1)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('trg_employee_memory_record_scope_insert','trg_employee_memory_record_scope_update')").fetchone()[0], 2)

    def test_memory_and_assignment_writes_require_the_same_tenant_project_employee(self):
        self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-ok','tenant-a','project-a','employee-a')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_record_triple_scope_mismatch"):
            self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-cross','tenant-a','project-a','employee-b')")
        self.db.execute("INSERT INTO employee_memory_events(id,tenant_id,project_id,employee_agent_id) VALUES('mem-ok','tenant-a','project-a','employee-a')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_triple_scope_mismatch"):
            self.db.execute("INSERT INTO employee_memory_events(id,tenant_id,project_id,employee_agent_id) VALUES('mem-cross','tenant-a','project-a','employee-b')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "manager_assignment_scope_mismatch"):
            self.db.execute("INSERT INTO manager_assignments(id,tenant_id,project_id,employee_agent_id,status) VALUES('assignment-cross','tenant-a','project-b','employee-a','queued')")

    def test_employee_memory_records_require_the_same_tenant_project_employee(self):
        self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-ok','tenant-a','project-a','employee-a')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_record_triple_scope_mismatch"):
            self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-cross','tenant-a','project-a','employee-b')")

    def test_project_resources_cannot_cross_tenant_project_bindings(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "project_workspace_scope_mismatch"):
            self.db.execute("INSERT INTO project_workspaces(id,tenant_id,project_id) VALUES('workspace-cross','tenant-a','project-b')")

    def test_consumed_signed_approval_payload_cannot_be_mutated(self):
        self.db.execute("""INSERT INTO repository_signed_approvals
          (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,repo_url,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at,nonce)
          VALUES ('sig-used','tenant-a','approval-used','project-a','employee-a','owner','repo','https://github.com/owner/repo','main',?, ?, ?, 'v1','2099-01-01T00:00:00Z',?)""",
          ("a" * 40, "b" * 64, "A" * 44, "n" * 32))
        self.db.execute("UPDATE repository_signed_approvals SET used_at='2026-12-26T00:00:00Z',consumed_at='2026-12-26T00:00:00Z' WHERE id='sig-used'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_binding_immutable_after_consumption"):
            self.db.execute("UPDATE repository_signed_approvals SET commit_sha=? WHERE id='sig-used'", ("c" * 40,))


if __name__ == "__main__":
    unittest.main(verbosity=2)
