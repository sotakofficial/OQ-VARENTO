import sqlite3
from pathlib import Path

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE tenants(id TEXT PRIMARY KEY);
CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE tenant_memberships(tenant_id TEXT NOT NULL,user_id TEXT NOT NULL,PRIMARY KEY(tenant_id,user_id));
CREATE TABLE tasks(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id));
CREATE TABLE agent_runtime_controls(tenant_id TEXT PRIMARY KEY,kill_switch_enabled INTEGER NOT NULL DEFAULT 0,max_parallel_agents INTEGER NOT NULL DEFAULT 3 CHECK(max_parallel_agents BETWEEN 1 AND 20));
CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE agent_jobs(
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id),task_id TEXT NOT NULL REFERENCES tasks(id),
 status TEXT NOT NULL DEFAULT 'queued',priority INTEGER NOT NULL DEFAULT 3,
 created_by TEXT REFERENCES users(id),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,
 UNIQUE(tenant_id,task_id)
);
CREATE TABLE agent_job_events(
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id),job_id TEXT NOT NULL REFERENCES agent_jobs(id),
 event_type TEXT NOT NULL,payload_json TEXT NOT NULL DEFAULT '{}',actor_user_id TEXT REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
""")
db.executescript(Path("migrations/0034_tenant_d1_dispatch_store.sql").read_text(encoding="utf-8"))
db.executemany("INSERT INTO tenants(id) VALUES(?)", [("ta",), ("tb",), ("tc",)])
db.executemany("INSERT INTO users(id) VALUES(?)", [("ua",), ("ub",), ("uc",)])
db.executemany("INSERT INTO tenant_memberships(tenant_id,user_id) VALUES(?,?)", [("ta","ua"),("tb","ub"),("tc","uc")])
db.executemany("INSERT INTO tasks(id,tenant_id) VALUES(?,?)", [("task-a","ta"),("task-b","tb"),("task-c","ta"),("task-d","tb"),("task-e","tc"),("task-f","tc")])
db.executemany("INSERT INTO agent_runtime_controls(tenant_id,max_parallel_agents) VALUES(?,?)", [("ta",3),("tb",2),("tc",2)])

def add_job(job_id, tenant, task, idem, neurons, date="2026-12-30", queue_limit=100):
    db.execute(
        "INSERT INTO agent_jobs(id,tenant_id,task_id,status,priority,created_by,idempotency_key,job_type,estimated_neurons,dispatch_budget_date,dispatch_queue_limit,created_at,updated_at) VALUES(?,?,?,'queued',3,?,?,?,?,?,?,?,?)",
        (job_id,tenant,task,"u"+tenant[-1],idem,"research",neurons,date,queue_limit,"2026-12-30T00:00:00Z","2026-12-30T00:00:00Z"),
    )

add_job("j1","ta","task-a","idem:123456789012",7990)
assert db.execute("SELECT reserved_neurons FROM tenant_neuron_budget WHERE tenant_id='ta' AND usage_date='2026-12-30'").fetchone() == (7990,)
try:
    add_job("j2","ta","task-c","idem:abcdefghijk",11)
except sqlite3.IntegrityError as exc:
    assert "dispatch_budget_hold" in str(exc)
else:
    raise AssertionError("daily tenant budget overshoot was accepted")
assert db.execute("SELECT COUNT(*) FROM agent_jobs WHERE tenant_id='ta'").fetchone() == (1,)

try:
    add_job("j3","ta","task-a","idem:zzzzzzzzzzzz",1)
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("duplicate tenant/task was accepted")
try:
    add_job("j4","ta","task-c","idem:123456789012",1)
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("duplicate tenant/idempotency key was accepted")

# Same task/idempotency strings are isolated by tenant.
add_job("j5","tb","task-b","idem:123456789012",1)
assert db.execute("SELECT COUNT(*) FROM agent_jobs WHERE idempotency_key='idem:123456789012'").fetchone() == (2,)

# Queue backpressure is atomic and creates no synthetic event.
try:
    add_job("j6","tb","task-d","idem:zzzzzzzzzzzz",1,queue_limit=1)
except sqlite3.IntegrityError as exc:
    assert "dispatch_backpressure" in str(exc)
else:
    raise AssertionError("queue limit was ignored")
assert db.execute("SELECT COUNT(*) FROM agent_jobs WHERE tenant_id='tb'").fetchone() == (1,)
assert db.execute("SELECT COUNT(*) FROM agent_job_events").fetchone() == (0,)

# Legacy/non-AI queue rows are excluded from dispatch queue and neuron ceilings.
db.execute(
    "INSERT INTO agent_jobs(id,tenant_id,task_id,status,priority,created_by,created_at,updated_at) VALUES('legacy','tc','task-e','queued',3,'uc','2026-12-30T00:00:00Z','2026-12-30T00:00:00Z')"
)
assert db.execute("SELECT reserved_neurons FROM tenant_neuron_budget WHERE tenant_id='tc'").fetchone() is None
add_job("ai-1","tc","task-f","idem:tc123456789012",5,queue_limit=1)
assert db.execute("SELECT reserved_neurons FROM tenant_neuron_budget WHERE tenant_id='tc' AND usage_date='2026-12-30'").fetchone() == (5,)

db.execute("UPDATE agent_runtime_controls SET kill_switch_enabled=1 WHERE tenant_id='tb'")
try:
    add_job("j7","tb","task-d","idem:kkkkkkkkkkkk",1)
except sqlite3.IntegrityError as exc:
    assert "dispatch_runtime_control_hold" in str(exc)
else:
    raise AssertionError("tenant kill switch was ignored")
assert db.execute("SELECT COUNT(*) FROM agent_jobs WHERE tenant_id='tb'").fetchone() == (1,)

assert db.execute("SELECT name FROM schema_migrations WHERE version=34").fetchone() == ("tenant_d1_dispatch_store",)
print("D1 DispatchStore migration acceptance checks passed.")
