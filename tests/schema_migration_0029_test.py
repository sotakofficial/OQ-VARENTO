#!/usr/bin/env python3
"""Executable SQLite compatibility and tenant-isolation tests for migration 0029."""
from pathlib import Path
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0029_unified_platform_domain_schema.sql"

class Migration0029Tests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript("""
          CREATE TABLE tenants(id TEXT PRIMARY KEY, name TEXT NOT NULL);
          CREATE TABLE users(id TEXT PRIMARY KEY, display_name TEXT NOT NULL);
          CREATE TABLE tenant_memberships(tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, PRIMARY KEY(tenant_id,user_id), FOREIGN KEY(tenant_id) REFERENCES tenants(id), FOREIGN KEY(user_id) REFERENCES users(id));
          CREATE TABLE agents(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), name TEXT NOT NULL);
          CREATE TABLE ai_managers(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id));
          CREATE TABLE projects(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id));
          CREATE TABLE tasks(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id));
          CREATE TABLE approvals(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id));
          CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL);
          INSERT INTO tenants VALUES ('t1','Tenant One'),('t2','Tenant Two');
          INSERT INTO users VALUES ('u1','Owner One'),('u2','Owner Two');
          INSERT INTO tenant_memberships VALUES ('t1','u1','owner'),('t2','u2','owner');
          INSERT INTO agents VALUES ('a1','t1','Employee One'),('a2','t2','Employee Two');
          INSERT INTO ai_managers VALUES ('m1','t1'),('m2','t2');
          INSERT INTO projects VALUES ('p1','t1'),('p2','t2');
          INSERT INTO tasks VALUES ('task1','t1'),('task2','t2');
          INSERT INTO approvals VALUES ('ap1','t1'),('ap2','t2');
        """)
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def test_migration_registers_version_and_expected_domain_tables(self):
        version = self.db.execute("SELECT name FROM schema_migrations WHERE version=29").fetchone()
        self.assertEqual(version[0], "unified_platform_domain_schema")
        expected = {
          "tenant_roles","tenant_role_permissions","user_role_bindings","brand_kits",
          "employee_memories","employee_memory_events","employee_evaluations",
          "agent_teams","agent_team_members","agent_workflows","tool_catalog",
          "tenant_tool_connections","employee_tool_grants","voice_sessions",
          "generated_apps","app_versions","deployments","seo_indexing_jobs",
          "video_projects","social_channels","scheduled_posts","channel_audits",
          "crm_contacts","company_invoices","company_expenses","automation_flows",
          "browser_tasks","manager_action_events"
        }
        actual = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertTrue(expected.issubset(actual))

    def test_exact_46_provider_catalog_is_seeded_unverified_and_ordered(self):
        rows = self.db.execute("SELECT sort_order,provider_key,integration_kind,pricing_state,enabled_globally FROM tool_catalog ORDER BY sort_order").fetchall()
        self.assertEqual(len(rows), 46)
        self.assertEqual([row[0] for row in rows], list(range(1,47)))
        self.assertTrue(all(row[2:] == ("unverified","unknown",0) for row in rows))
        self.assertEqual(rows[0][1], "gemini_nano_banana")
        self.assertEqual(rows[-1][1], "mcp")

    def test_employee_memory_rejects_cross_tenant_agent(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_tenant_mismatch"):
            self.db.execute("""INSERT INTO employee_memories
              (id,tenant_id,employee_agent_id,memory_tier,namespace_key,content_text)
              VALUES ('mem-x','t1','a2','semantic','t1:a2','should reject')""")

    def test_employee_memory_accepts_same_tenant_agent(self):
        self.db.execute("""INSERT INTO employee_memories
          (id,tenant_id,employee_agent_id,memory_tier,namespace_key,content_text,created_by)
          VALUES ('mem-ok','t1','a1','semantic','t1:a1','approved memory','u1')""")
        self.assertEqual(self.db.execute("SELECT tenant_id FROM employee_memories WHERE id='mem-ok'").fetchone()[0], "t1")

    def test_employee_memory_project_scope_uses_cascade_and_matching_triple_indexes(self):
        fk_memory = [row for row in self.db.execute("PRAGMA foreign_key_list(employee_memories)") if row[3] == "project_id"]
        fk_events = [row for row in self.db.execute("PRAGMA foreign_key_list(employee_memory_events)") if row[3] == "project_id"]
        self.assertEqual(len(fk_memory), 1)
        self.assertEqual(len(fk_events), 1)
        self.assertEqual(fk_memory[0][6], "CASCADE")
        self.assertEqual(fk_events[0][6], "CASCADE")
        indexes = {row[0]: row[1] for row in self.db.execute("SELECT name,sql FROM sqlite_master WHERE type='index'")}
        self.assertIn("idx_employee_memories_triple", indexes)
        self.assertIn("idx_employee_memory_events_triple", indexes)
        self.assertNotIn("idx_employee_memories_project_scope", indexes)
        self.assertNotIn("idx_employee_memory_events_project_scope", indexes)
        self.assertIn("tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,updated_at DESC", indexes["idx_employee_memories_triple"])
        self.assertIn("tenant_id,project_id,employee_agent_id,created_at DESC", indexes["idx_employee_memory_events_triple"])

    def test_project_deletion_cascades_project_scoped_memory_and_event_rows(self):
        self.db.execute("""INSERT INTO employee_memories
          (id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text)
          VALUES ('mem-delete','t1','p1','a1','semantic','t1:a1','project scoped')""")
        self.db.execute("""INSERT INTO employee_memory_events
          (id,tenant_id,project_id,employee_agent_id,memory_id,event_type)
          VALUES ('event-delete','t1','p1','a1','mem-delete','created')""")
        self.db.execute("DELETE FROM projects WHERE id='p1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM employee_memories WHERE id='mem-delete'").fetchone()[0], 0)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM employee_memory_events WHERE id='event-delete'").fetchone()[0], 0)
    def test_employee_tool_grant_rejects_cross_tenant_connection(self):
        self.db.execute("""INSERT INTO tenant_tool_connections
          (id,tenant_id,provider_key,connection_scope,connection_state)
          VALUES ('conn-t2','t2','gemini_nano_banana','tenant','pending')""")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_tool_grant_agent_mismatch|employee_tool_grant_connection_mismatch"):
            self.db.execute("""INSERT INTO employee_tool_grants
              (tenant_id,employee_agent_id,connection_id,capability_key)
              VALUES ('t1','a1','conn-t2','read')""")

    def test_verified_connection_requires_secret_manager_reference(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "verified_tool_connection_requires_secret_reference"):
            self.db.execute("""INSERT INTO tenant_tool_connections
              (id,tenant_id,provider_key,connection_scope,connection_state)
              VALUES ('conn-unverified','t1','gemini_nano_banana','tenant','verified')""")

    def test_browser_task_rejects_cross_tenant_project(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "browser_task_project_tenant_mismatch"):
            self.db.execute("""INSERT INTO browser_tasks
              (id,tenant_id,requested_by,project_id,target_url,task_intent)
              VALUES ('bt-x','t1','u1','p2','https://example.com','read public page')""")

    def test_scheduled_post_rejects_cross_tenant_channel(self):
        self.db.execute("""INSERT INTO social_channels
          (id,tenant_id,platform_key,channel_name)
          VALUES ('ch-t2','t2','youtube','Other tenant channel')""")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "scheduled_post_channel_tenant_mismatch"):
            self.db.execute("""INSERT INTO scheduled_posts
              (id,tenant_id,social_channel_id,scheduled_for)
              VALUES ('post-x','t1','ch-t2','2026-12-26T12:00:00Z')""")

if __name__ == "__main__":
    unittest.main(verbosity=2)
