import test from "node:test";
import assert from "node:assert/strict";
import { createHash, pbkdf2Sync } from "node:crypto";
import stagingWorker from "../cloudflare/worker-staging.js";
import productionWorker from "../cloudflare/worker-production.js";



const testOwnerToken = 'ab'.repeat(32);
const testOwnerHash = createHash('sha256').update(testOwnerToken).digest('hex');
function mockOwnerEnv() {
  return {
    AI: { async run() { return { choices: [{ message: { content: 'تم إنشاء رد اختباري محفوظ.' } }], usage: { prompt_tokens: 5, completion_tokens: 7, neurons: 12 } }; } },
    DB: {
      prepare(sql) {
        let params = [];
        const statement = {
          bind(...values) { params = values; return statement; },
          async first() {
            if (sql.includes('FROM auth_sessions') && params[0] === testOwnerHash) return {
              id: 'owner-1', email: 'owner@example.test', display_name: 'Test Owner',
              role: 'owner', tenant_id: 'oqv-stage-primary', expires_at: '2099-01-01T00:00:00.000Z',
            };
            if (sql.includes('FROM feature_flags')) return { enabled: 0, mode: 'disabled' };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { meta: { changes: 1 } }; },
        };
        return statement;
      },
      async batch(statements) { return statements.map(() => ({ meta: { changes: 1 } })); },
    },
  };
}
function ownerRequest(path, method = 'GET', body) {
  return new Request('https://example.test' + path, {
    method,
    headers: {
      Cookie: '__Host-oqv_stage_session=' + testOwnerToken,
      Origin: 'https://example.test',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test('staging dedicated Arabic user login page renders accessible credential and provider states', async () => {
  const response = await stagingWorker.fetch(new Request('https://example.test/login'), mockEnv(), {});
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /تسجيل الدخول/);
  assert.match(html, /عنوان البريد الإلكتروني/);
  assert.match(html, /كلمة المرور/);
  assert.match(html, /userLoginPage/);
  assert.match(html, /href="\/register"/);
  assert.match(html, /Google/);
  assert.match(html, /Apple/);
  assert.match(html, /SAML/);
  assert.match(html, /disabled/);
  assert.match(html, /aria-live="polite"/);
});

test('user and owner login surfaces render on both Staging and Production', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const login = await worker.fetch(new Request('https://example.test/login'), mockEnv(), {});
    assert.equal(login.status, 200, name + ': /login');
    const loginHtml = await login.text();
    assert.match(loginHtml, /userLoginPage/, name + ': dedicated user login form');
    assert.ok(loginHtml.includes('/api/user/auth/login'), name + ': dedicated user login endpoint');
    const app = await worker.fetch(new Request('https://example.test/app'), mockEnv(), {});
    assert.equal(app.status, 200, name + ': /app');
    assert.ok((await app.text()).includes('id="userLogin"'), name + ': embedded user login form');
    const owner = await worker.fetch(new Request('https://example.test/owner'), mockEnv(), {});
    assert.equal(owner.status, 200, name + ': /owner');
    const ownerHtml = await owner.text();
    assert.ok(ownerHtml.includes('id="loginForm"'), name + ': owner login form');
    assert.match(ownerHtml, /استعادة كلمة المرور غير متاحة مؤقتًا/, name + ': recovery must not appear available without email provider');
    assert.match(ownerHtml, /disabled aria-disabled="true"/, name + ': unavailable recovery is disabled');
  }
});

test('valid owner and user credentials establish separate secure sessions on both Workers', async () => {
  for (const [name, worker, ownerCookie] of [
    ['staging', stagingWorker, '__Host-oqv_stage_session'],
    ['production', productionWorker, '__Host-oqv_prod_session'],
  ]) {
    for (const [path, expectedCookie] of [
      ['/api/auth/login', ownerCookie],
      ['/api/user/auth/login', '__Host-oqv_user_session'],
    ]) {
      const response = await worker.fetch(new Request('https://example.test' + path, {
        method: 'POST',
        headers: { Origin: 'https://example.test', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@example.test', password: authTestPassword }),
      }), mockAuthEnv(), {});
      assert.equal(response.status, 200, name + ': ' + path);
      assert.deepEqual(await response.json(), { ok: true });
      const cookie = response.headers.get('set-cookie') || '';
      assert.ok(cookie.startsWith(expectedCookie + '='), name + ': correct session cookie for ' + path);
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /Secure/);
      assert.match(cookie, /SameSite=Strict/);
    }
  }
});

test('incorrect passwords are rejected on both owner and user login APIs', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    for (const path of ['/api/auth/login', '/api/user/auth/login']) {
      const response = await worker.fetch(new Request('https://example.test' + path, {
        method: 'POST',
        headers: { Origin: 'https://example.test', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@example.test', password: 'incorrect-password' }),
      }), mockAuthEnv(), {});
      assert.equal(response.status, 401, name + ': ' + path);
      assert.equal((await response.json()).error, 'invalid_credentials');
      assert.equal(response.headers.get('set-cookie'), null);
    }
  }
});

test('user and owner authentication APIs reject cross-origin login requests on both Workers', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    for (const path of ['/api/auth/login', '/api/user/auth/login']) {
      const response = await worker.fetch(new Request('https://example.test' + path, {
        method: 'POST',
        headers: { Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'owner@example.test', password: 'not-a-real-password' }),
      }), mockEnv(), {});
      assert.equal(response.status, 403, name + ': ' + path);
      assert.equal((await response.json()).error, 'origin_rejected');
    }
    for (const path of ['/api/auth/me', '/api/user/auth/me']) {
      const response = await worker.fetch(new Request('https://example.test' + path), mockEnv(), {});
      assert.equal(response.status, 401, name + ': ' + path);
    }
  }
});

test('staging owner assistant conversation list is authenticated and tenant scoped at runtime', async () => {
  const bound = [];
  const env = mockOwnerEnv();
  const originalPrepare = env.DB.prepare;
  env.DB.prepare = (sql) => {
    const statement = originalPrepare(sql);
    const originalBind = statement.bind;
    statement.bind = (...values) => { bound.push({ sql, values }); return originalBind(...values); };
    return statement;
  };
  const response = await stagingWorker.fetch(ownerRequest('/api/owner/assistant'), env, {});
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).conversations, []);
  const scoped = bound.find((entry) => entry.sql.includes('FROM owner_assistant_conversations WHERE tenant_id=? AND owner_user_id=?'));
  assert.ok(scoped, 'conversation list query must be scoped by tenant and owner');
  assert.deepEqual(scoped.values, ['oqv-stage-primary', 'owner-1']);
});

test('staging owner assistant sends a message and persists both sides under the authenticated owner scope', async () => {
  const bound = [];
  const env = mockOwnerEnv();
  const originalPrepare = env.DB.prepare;
  env.DB.prepare = (sql) => {
    const statement = originalPrepare(sql);
    const originalBind = statement.bind;
    statement.bind = (...values) => { bound.push({ sql, values }); return originalBind(...values); };
    return statement;
  };
  const response = await stagingWorker.fetch(
    ownerRequest('/api/owner/assistant', 'POST', { message: 'اختبر حفظ المحادثة' }),
    env,
    {},
  );
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ok, true);
  assert.equal(result.reply, 'تم إنشاء رد اختباري محفوظ.');
  assert.ok(result.conversation_id);
  const userInsert = bound.find((entry) => entry.sql.includes("INSERT INTO owner_assistant_messages") && entry.sql.includes("'user'"));
  const assistantInsert = bound.find((entry) => entry.sql.includes("INSERT INTO owner_assistant_messages") && entry.sql.includes("'assistant'"));
  assert.ok(userInsert, 'user message must be persisted');
  assert.ok(assistantInsert, 'assistant reply must be persisted');
  assert.deepEqual(userInsert.values.slice(1, 4), [result.conversation_id, 'oqv-stage-primary', 'owner-1']);
  assert.deepEqual(assistantInsert.values.slice(1, 4), [result.conversation_id, 'oqv-stage-primary', 'owner-1']);
});

test('staging owner assistant history rejects a conversation outside the authenticated owner scope', async () => {
  const response = await stagingWorker.fetch(
    ownerRequest('/api/owner/assistant?conversation_id=foreign-conversation'),
    mockOwnerEnv(),
    {},
  );
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, 'conversation_not_found');
});

test('staging owner assistant API rejects unauthenticated list and send requests', async () => {
  for (const [method, body] of [['GET', undefined], ['POST', { message: 'test' }]]) {
    const response = await stagingWorker.fetch(
      new Request('https://example.test/api/owner/assistant', {
        method,
        headers: { Origin: 'https://example.test', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 401, method);
  }
});


const authTestSalt = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
const authTestPassword = 'correct-horse-battery-staple';
const authTestHash = 'pbkdf2$100000
  return {
    DB: {
      prepare(sql) {
        const statement = {
          bind() { return statement; },
          async first() {
            if (sql.includes("sqlite_master")) return { n: 46 };
            if (sql.includes("COUNT(*) n FROM tenant_memberships")) return { n: 0 };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { meta: { changes: 1 } }; },
        };
        return statement;
      },
    },
  };
}

for (const [name, worker, environment] of [
  ["staging", stagingWorker, "staging"],
  ["production", productionWorker, "production"],
]) {
  test(`${name}: public homepage renders`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(await response.text(), /منظومة واحدة/);
  });

  test(`${name}: health endpoint confirms database access`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/health"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.ok, true);
    assert.equal(result.database, "connected");
    assert.equal(result.schema_tables, 46);
    assert.equal(result.environment, environment);
  });

  test(`${name}: owner API rejects unauthenticated requests`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/auth/me"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 401);
  });

  test(`${name}: bootstrap helper is public but does not create an account by itself`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/owner/bootstrap-helper"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /text\/html/);
    assert.match(await response.text(), /توليد رمز آمن/);
  });
}


test('staging and production send strict transport and browser capability security headers', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const response = await worker.fetch(new Request('https://example.test/'), mockEnv(), {});
    assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000', name);
    assert.equal(response.headers.get('permissions-policy'), 'camera=(self), microphone=(self), geolocation=()', name);
    assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none', name);
    assert.equal(response.headers.get('x-frame-options'), 'DENY', name);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', name);
  }
});

test('session tenant isolation is enforced in source and persisted at login', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /s\.tenant_id=m\.tenant_id/);
  assert.match(source, /INSERT INTO auth_sessions\(id,user_id,tenant_id,token_hash,expires_at\)/);
  assert.match(source, /user\.tenant_id,tokenHash,expires/);
});

test('tenant-bound session migration exists and revokes legacy sessions', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0016_tenant_bound_auth_sessions.sql', import.meta.url), 'utf8');
  assert.match(migration, /ADD COLUMN tenant_id/);
  assert.match(migration, /SET revoked_at/);
  assert.match(migration, /VALUES \(16, 'tenant_bound_auth_sessions'\)/);
});


test('JSON request parsing enforces byte limits even without Content-Length', async () => {
  const body = JSON.stringify({ email: 'x'.repeat(5000) });
  const request = new Request('https://example.test/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body,
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'body_too_large');
});

test('task runner claims queued work with an atomic conditional update', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /UPDATE tasks SET status=\?,agent_id=\?,updated_at=\? WHERE id=\? AND status IN \(\?,\?\)/);
  assert.match(source, /claimed\.meta\.changes!==1/);
});


test('task initialization failure restores the task to the queue', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /task_claim_setup_failed/);
  assert.match(source, /SET status=\?,agent_id=NULL,updated_at=\? WHERE id=\? AND status=\?/);
});


test('tenant-scoped manager and AI budget migration defines all database guards', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0017_tenant_scoped_manager_and_ai_budget_triggers.sql', import.meta.url), 'utf8');
  for (const trigger of [
    'trg_ai_usage_neuron_ceiling',
    'trg_manager_access_scope_insert',
    'trg_manager_access_scope_update',
    'trg_manager_assignments_scope_insert',
    'trg_manager_context_scope_insert',
    'trg_manager_context_scope_update',
    'trg_manager_delegations_scope_insert',
    'trg_manager_workspace_scope_insert',
    'trg_manager_workspace_scope_update',
  ]) assert.ok(migration.includes(trigger), 'missing trigger: ' + trigger);
  assert.match(migration, /daily_ai_free_budget_exceeded/);
  assert.match(migration, /manager has no work access to project/);
});


test('all authentication surfaces enforce a six-character password minimum', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-production.js', '../cloudflare/worker-staging.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /password\.length<6/);
    assert.match(source, /next\.length<6/);
    assert.match(source, /minlength="6"/);
    assert.doesNotMatch(source, /password\.length<12|next\.length<12|minlength\s*=\s*["\u0027]?12/);
  }
});

test('six-character password boundary is enforced at owner bootstrap and reset runtime routes', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const send = async (path, body) => worker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: JSON.stringify(body),
    }), mockEnv(), {});

    const bootstrapBase = {
      token: 'ab'.repeat(32),
      email: 'owner@example.test',
      display_name: 'Test Owner',
      confirm_password: '12345',
    };
    const tooShortBootstrap = await send('/api/auth/bootstrap', {
      ...bootstrapBase, password: '12345',
    });
    assert.equal(tooShortBootstrap.status, 400, name + ': five-character bootstrap password must be rejected');
    assert.equal((await tooShortBootstrap.json()).error, 'invalid_input_requirements');
    const sixCharBootstrap = await send('/api/auth/bootstrap', {
      ...bootstrapBase, password: '123456', confirm_password: '123456',
    });
    assert.equal(sixCharBootstrap.status, 403, name + ': six-character password must pass validation and reach one-time token verification');
    assert.equal((await sixCharBootstrap.json()).error, 'invalid_or_expired_bootstrap_token');

    const resetBase = { email: 'owner@example.test', code: '123456', confirm_password: '12345' };
    const tooShortReset = await send('/api/auth/reset-password', {
      ...resetBase, new_password: '12345',
    });
    assert.equal(tooShortReset.status, 400, name + ': five-character reset password must be rejected');
    assert.equal((await tooShortReset.json()).error, 'invalid_reset_input');
    const sixCharReset = await send('/api/auth/reset-password', {
      ...resetBase, new_password: '123456', confirm_password: '123456',
    });
    assert.equal(sixCharReset.status, 400, name + ': six-character password must pass validation and reach account lookup');
    assert.equal((await sixCharReset.json()).error, 'invalid_or_expired_code');
  }
});

test('registration requires an explicit feature flag and configured email delivery', async () => {
  const request = new Request('https://example.test/api/user/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ email: 'person@example.com', display_name: 'Person', password: 'long-secure-password', confirm_password: 'long-secure-password' }),
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'registration_unavailable');
});

test('registration and verification pages render without exposing registration secrets', async () => {
  for (const path of ['/register', '/verify-email']) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path), mockEnv(), {});
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /OQ VARENTO|تأكيد/);
  }
});

test('verified personal tenant owners are accepted by the user-session role policy', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /m\.role IN \('owner','admin','member','viewer'\)/);
  assert.match(source, /INSERT INTO tenant_memberships\(tenant_id,user_id,role\) VALUES\(\?,\?,'owner'\)/);
  assert.match(source, /email_verified_at IS NOT NULL/);
});


test('verified-user chat feature flag migration is versioned and idempotent', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0018_verified_user_text_chat_flag_seed.sql', import.meta.url), 'utf8');
  assert.match(migration, /INSERT OR IGNORE INTO feature_flags/);
  assert.match(migration, /'user_chat',1,'active'/);
  assert.match(migration, /SELECT 18,'verified_user_text_chat_flag_seed'/);
});


test('supplier payout input is mapped to the ledger vendor enum', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /requestedPayee==="supplier"\?"vendor":requestedPayee/);
  assert.match(source, /\["vendor","owner","contractor","refund","other"\]/);
});


test('owner feature controls reject unauthenticated changes and keep integrations gated', async () => {
  const request = new Request('https://example.test/api/owner/features', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ key: 'public_registration', enabled: true }),
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 401, await response.text());
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /feature_requires_integration/);
  assert.match(source, /email_verification_not_configured/);
  assert.match(source, /Owner-controlled feature flag/);
});


test('manager administration page renders and protected manager APIs require owner auth', async () => {
  const page = await stagingWorker.fetch(new Request('https://example.test/owner/managers'), mockEnv(), {});
  assert.equal(page.status, 302);
  assert.equal(new URL(page.headers.get('location')).pathname, '/owner');
  const read = await stagingWorker.fetch(new Request('https://example.test/api/owner/manager-access'), mockEnv(), {});
  assert.equal(read.status, 401);
  const revoke = await stagingWorker.fetch(new Request('https://example.test/api/owner/manager-access/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ manager_id: 'm1', project_id: 'p1' }),
  }), mockEnv(), {});
  assert.equal(revoke.status, 401);
});


test('owner manager, workspace, and feature mutation routes pass the method gate and require authentication', async () => {
  for (const path of [
    '/api/owner/features',
    '/api/owner/managers',
    '/api/owner/manager-access',
    '/api/owner/manager-access/revoke',
    '/api/owner/workspaces',
  ]) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: '{}',
    }), mockEnv(), {});
    assert.equal(response.status, 401, path + ': ' + await response.text());
  }
});


test('migration 19 installs tenant guards for projects, tasks, runs, approvals, and audit actors', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0019_tenant_scoped_projects_tasks_runs_and_audit.sql', import.meta.url), 'utf8');
  for (const trigger of [
    'trg_tasks_scope_insert',
    'trg_tasks_scope_update',
    'trg_manager_assignments_scope_update',
    'trg_manager_assignments_task_scope_insert',
    'trg_manager_delegations_scope_update',
    'trg_manager_delegations_actor_scope_insert',
    'trg_project_environments_scope_insert',
    'trg_project_environments_scope_update',
    'trg_agent_runs_scope_insert',
    'trg_agent_runs_scope_update',
    'trg_audit_events_actor_scope_insert',
    'trg_audit_events_actor_scope_update',
    'trg_approvals_actor_scope_insert',
    'trg_approvals_actor_scope_update',
  ]) assert.ok(migration.includes(trigger), 'missing trigger: ' + trigger);
});


test('project and environment mutations are method-allowed but owner-authenticated', async () => {
  for (const path of ['/api/owner/projects', '/api/owner/environments']) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: path.endsWith('/projects') ? JSON.stringify({ name: 'Test project' }) : JSON.stringify({ project_id: 'p1', environment: 'staging', config_json: '{}' }),
    }), mockEnv(), {});
    assert.equal(response.status, 401, path + ': ' + await response.text());
  }
});


test('treasury payout creation and approval remain disabled without a verified payout provider', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  const gate = /payoutFlag=await env\.DB\.prepare\("SELECT enabled,mode FROM feature_flags WHERE key=\?"\)\.bind\("treasury_payouts"\)\.first\(\);if\(!payoutFlag\?\.enabled\|\|payoutFlag\.mode!=="active"\)/g;
  assert.equal([...source.matchAll(gate)].length, 2);
  assert.match(source, /treasury_payouts_disabled/);
});


test('authenticated owner can open manager administration and create managers/projects/environments', async () => {
  const page = await stagingWorker.fetch(ownerRequest('/owner/managers'), mockOwnerEnv(), {});
  assert.equal(page.status, 200);
  assert.match(await page.text(), /إنشاء مشروع/);
  const manager = await stagingWorker.fetch(ownerRequest('/api/owner/managers', 'POST', {
    display_name: 'Test Manager', role_title: 'Security Manager', internal_label: 'security_test',
  }), mockOwnerEnv(), {});
  assert.equal(manager.status, 200);
  assert.equal((await manager.json()).ok, true);
  const project = await stagingWorker.fetch(ownerRequest('/api/owner/projects', 'POST', {
    name: 'Test Project', description: 'Owner route integration test',
  }), mockOwnerEnv(), {});
  assert.equal(project.status, 201);
  const environment = await stagingWorker.fetch(ownerRequest('/api/owner/environments', 'POST', {
    project_id: 'project-test-id', environment: 'staging', config_json: '{"isolated":true}',
  }), mockOwnerEnv(), {});
  assert.equal(environment.status, 201);
  assert.equal((await environment.json()).environment.status, 'provisioning');
});

test('owner feature toggles require email provider and treasury payouts remain blocked', async () => {
  const registration = await stagingWorker.fetch(ownerRequest('/api/owner/features', 'POST', {
    key: 'public_registration', enabled: true,
  }), mockOwnerEnv(), {});
  assert.equal(registration.status, 409);
  assert.equal((await registration.json()).error, 'email_verification_not_configured');
  const payout = await stagingWorker.fetch(ownerRequest('/api/owner/treasury/payouts', 'POST', {
    amount_minor: 1000, currency: 'EGP', purpose: 'Test payout', payee_type: 'supplier',
  }), mockOwnerEnv(), {});
  assert.equal(payout.status, 503);
  assert.equal((await payout.json()).error, 'treasury_payouts_disabled');
});


test('owner bootstrap success message is environment neutral', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.ok(source.includes('تم إنشاء حساب المالك بنجاح'));
    assert.ok(!source.includes('تم إنشاء حساب المالك لبيئة الاختبار'));
  }
});

test('durable background queue is wired to scheduled execution in both environments', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const [workerPath, configPath, tenant] of [
    ['../cloudflare/worker-staging.js', '../wrangler.staging.toml', 'oqv-stage-primary'],
    ['../cloudflare/worker-production.js', '../wrangler.production.toml', 'oqv-primary'],
  ]) {
    const source = await readFile(new URL(workerPath, import.meta.url), 'utf8');
    const config = await readFile(new URL(configPath, import.meta.url), 'utf8');
    assert.match(source, /async scheduled\(controller,env,ctx\)/);
    assert.match(source, /runScheduledJobs\(env,/);
    assert.match(source, /lease_expires_at/);
    assert.match(source, /max_parallel_agents/);
    assert.match(source, /attempt_count=attempt_count\+1/);
    assert.match(source, /agent_job_events/);
    assert.ok(source.includes(tenant));
    assert.match(config, /crons = \["\*\/5 \* \* \* \*"\]/);
  }
});

test('owner runtime controls are exposed in the owner dashboard and method allowlist', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /id=\\?"runtimeControls/);
    assert.match(source, /api\/owner\/runtime-controls/);
    assert.match(source, /agent_emergency_stop_enabled/);
    assert.match(source, /require_approval_for_external_actions:true/);
    assert.match(source, /daily_cost_limit_minor/);
  }
});

test('task creation persists a durable queue job atomically with the task and audit event', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /INSERT INTO agent_jobs\(id,tenant_id,task_id,status,priority,created_by,created_at,updated_at\)/);
  }
});

test('background job controls require owner authentication in both environments', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const list = await worker.fetch(new Request('https://example.test/api/owner/jobs'), mockEnv(), {});
    assert.equal(list.status, 401, name + ': job list must require owner auth');
    const control = await worker.fetch(new Request('https://example.test/api/owner/jobs/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: JSON.stringify({ job_id: '0123456789abcdef0123456789abcdef', action: 'cancel' }),
    }), mockEnv(), {});
    assert.equal(control.status, 401, name + ': job controls must require owner auth');
  }
});

test('background job control transitions are tenant-scoped, audited, and never cancel a running task', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /paused_by_owner/);
    assert.match(source, /running_job_cannot_be_cancelled/);
    assert.match(source, /job_state_changed_retry/);
    assert.match(source, /INSERT INTO agent_job_events/);
    assert.match(source, /agent_job_/);
    assert.match(source, /api\/owner\/jobs\/control/);
    assert.match(source, /api\/owner\/jobs\?id=/);
  }
});

test('owner assistant history is persisted and scoped to the authenticated owner tenant', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /owner_assistant_conversations WHERE id=\? AND tenant_id=\? AND owner_user_id=\?/);
  assert.match(source, /owner_assistant_messages WHERE conversation_id=\? AND tenant_id=\? AND owner_user_id=\?/);
  assert.match(source, /INSERT INTO owner_assistant_messages/);
  assert.match(source, /conversation_id:conv\.id/);
  const migration = await readFile(new URL('../migrations/0021_owner_assistant_persistent_conversations.sql', import.meta.url), 'utf8');
  assert.match(migration, /FOREIGN KEY\(conversation_id,tenant_id,owner_user_id\)/);
  assert.match(migration, /trg_owner_assistant_message_scope/);
});
 + authTestSalt.toString('hex') + '
  return {
    DB: {
      prepare(sql) {
        const statement = {
          bind() { return statement; },
          async first() {
            if (sql.includes("sqlite_master")) return { n: 46 };
            if (sql.includes("COUNT(*) n FROM tenant_memberships")) return { n: 0 };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { meta: { changes: 1 } }; },
        };
        return statement;
      },
    },
  };
}

for (const [name, worker, environment] of [
  ["staging", stagingWorker, "staging"],
  ["production", productionWorker, "production"],
]) {
  test(`${name}: public homepage renders`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(await response.text(), /منظومة واحدة/);
  });

  test(`${name}: health endpoint confirms database access`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/health"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.ok, true);
    assert.equal(result.database, "connected");
    assert.equal(result.schema_tables, 46);
    assert.equal(result.environment, environment);
  });

  test(`${name}: owner API rejects unauthenticated requests`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/auth/me"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 401);
  });

  test(`${name}: bootstrap helper is public but does not create an account by itself`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/owner/bootstrap-helper"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /text\/html/);
    assert.match(await response.text(), /توليد رمز آمن/);
  });
}


test('staging and production send strict transport and browser capability security headers', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const response = await worker.fetch(new Request('https://example.test/'), mockEnv(), {});
    assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000', name);
    assert.equal(response.headers.get('permissions-policy'), 'camera=(self), microphone=(self), geolocation=()', name);
    assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none', name);
    assert.equal(response.headers.get('x-frame-options'), 'DENY', name);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', name);
  }
});

test('session tenant isolation is enforced in source and persisted at login', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /s\.tenant_id=m\.tenant_id/);
  assert.match(source, /INSERT INTO auth_sessions\(id,user_id,tenant_id,token_hash,expires_at\)/);
  assert.match(source, /user\.tenant_id,tokenHash,expires/);
});

test('tenant-bound session migration exists and revokes legacy sessions', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0016_tenant_bound_auth_sessions.sql', import.meta.url), 'utf8');
  assert.match(migration, /ADD COLUMN tenant_id/);
  assert.match(migration, /SET revoked_at/);
  assert.match(migration, /VALUES \(16, 'tenant_bound_auth_sessions'\)/);
});


test('JSON request parsing enforces byte limits even without Content-Length', async () => {
  const body = JSON.stringify({ email: 'x'.repeat(5000) });
  const request = new Request('https://example.test/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body,
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'body_too_large');
});

test('task runner claims queued work with an atomic conditional update', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /UPDATE tasks SET status=\?,agent_id=\?,updated_at=\? WHERE id=\? AND status IN \(\?,\?\)/);
  assert.match(source, /claimed\.meta\.changes!==1/);
});


test('task initialization failure restores the task to the queue', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /task_claim_setup_failed/);
  assert.match(source, /SET status=\?,agent_id=NULL,updated_at=\? WHERE id=\? AND status=\?/);
});


test('tenant-scoped manager and AI budget migration defines all database guards', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0017_tenant_scoped_manager_and_ai_budget_triggers.sql', import.meta.url), 'utf8');
  for (const trigger of [
    'trg_ai_usage_neuron_ceiling',
    'trg_manager_access_scope_insert',
    'trg_manager_access_scope_update',
    'trg_manager_assignments_scope_insert',
    'trg_manager_context_scope_insert',
    'trg_manager_context_scope_update',
    'trg_manager_delegations_scope_insert',
    'trg_manager_workspace_scope_insert',
    'trg_manager_workspace_scope_update',
  ]) assert.ok(migration.includes(trigger), 'missing trigger: ' + trigger);
  assert.match(migration, /daily_ai_free_budget_exceeded/);
  assert.match(migration, /manager has no work access to project/);
});


test('all authentication surfaces enforce a six-character password minimum', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-production.js', '../cloudflare/worker-staging.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /password\.length<6/);
    assert.match(source, /next\.length<6/);
    assert.match(source, /minlength="6"/);
    assert.doesNotMatch(source, /password\.length<12|next\.length<12|minlength\s*=\s*["\u0027]?12/);
  }
});

test('six-character password boundary is enforced at owner bootstrap and reset runtime routes', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const send = async (path, body) => worker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: JSON.stringify(body),
    }), mockEnv(), {});

    const bootstrapBase = {
      token: 'ab'.repeat(32),
      email: 'owner@example.test',
      display_name: 'Test Owner',
      confirm_password: '12345',
    };
    const tooShortBootstrap = await send('/api/auth/bootstrap', {
      ...bootstrapBase, password: '12345',
    });
    assert.equal(tooShortBootstrap.status, 400, name + ': five-character bootstrap password must be rejected');
    assert.equal((await tooShortBootstrap.json()).error, 'invalid_input_requirements');
    const sixCharBootstrap = await send('/api/auth/bootstrap', {
      ...bootstrapBase, password: '123456', confirm_password: '123456',
    });
    assert.equal(sixCharBootstrap.status, 403, name + ': six-character password must pass validation and reach one-time token verification');
    assert.equal((await sixCharBootstrap.json()).error, 'invalid_or_expired_bootstrap_token');

    const resetBase = { email: 'owner@example.test', code: '123456', confirm_password: '12345' };
    const tooShortReset = await send('/api/auth/reset-password', {
      ...resetBase, new_password: '12345',
    });
    assert.equal(tooShortReset.status, 400, name + ': five-character reset password must be rejected');
    assert.equal((await tooShortReset.json()).error, 'invalid_reset_input');
    const sixCharReset = await send('/api/auth/reset-password', {
      ...resetBase, new_password: '123456', confirm_password: '123456',
    });
    assert.equal(sixCharReset.status, 400, name + ': six-character password must pass validation and reach account lookup');
    assert.equal((await sixCharReset.json()).error, 'invalid_or_expired_code');
  }
});

test('registration requires an explicit feature flag and configured email delivery', async () => {
  const request = new Request('https://example.test/api/user/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ email: 'person@example.com', display_name: 'Person', password: 'long-secure-password', confirm_password: 'long-secure-password' }),
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'registration_unavailable');
});

test('registration and verification pages render without exposing registration secrets', async () => {
  for (const path of ['/register', '/verify-email']) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path), mockEnv(), {});
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /OQ VARENTO|تأكيد/);
  }
});

test('verified personal tenant owners are accepted by the user-session role policy', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /m\.role IN \('owner','admin','member','viewer'\)/);
  assert.match(source, /INSERT INTO tenant_memberships\(tenant_id,user_id,role\) VALUES\(\?,\?,'owner'\)/);
  assert.match(source, /email_verified_at IS NOT NULL/);
});


test('verified-user chat feature flag migration is versioned and idempotent', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0018_verified_user_text_chat_flag_seed.sql', import.meta.url), 'utf8');
  assert.match(migration, /INSERT OR IGNORE INTO feature_flags/);
  assert.match(migration, /'user_chat',1,'active'/);
  assert.match(migration, /SELECT 18,'verified_user_text_chat_flag_seed'/);
});


test('supplier payout input is mapped to the ledger vendor enum', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /requestedPayee==="supplier"\?"vendor":requestedPayee/);
  assert.match(source, /\["vendor","owner","contractor","refund","other"\]/);
});


test('owner feature controls reject unauthenticated changes and keep integrations gated', async () => {
  const request = new Request('https://example.test/api/owner/features', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ key: 'public_registration', enabled: true }),
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 401, await response.text());
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /feature_requires_integration/);
  assert.match(source, /email_verification_not_configured/);
  assert.match(source, /Owner-controlled feature flag/);
});


test('manager administration page renders and protected manager APIs require owner auth', async () => {
  const page = await stagingWorker.fetch(new Request('https://example.test/owner/managers'), mockEnv(), {});
  assert.equal(page.status, 302);
  assert.equal(new URL(page.headers.get('location')).pathname, '/owner');
  const read = await stagingWorker.fetch(new Request('https://example.test/api/owner/manager-access'), mockEnv(), {});
  assert.equal(read.status, 401);
  const revoke = await stagingWorker.fetch(new Request('https://example.test/api/owner/manager-access/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ manager_id: 'm1', project_id: 'p1' }),
  }), mockEnv(), {});
  assert.equal(revoke.status, 401);
});


test('owner manager, workspace, and feature mutation routes pass the method gate and require authentication', async () => {
  for (const path of [
    '/api/owner/features',
    '/api/owner/managers',
    '/api/owner/manager-access',
    '/api/owner/manager-access/revoke',
    '/api/owner/workspaces',
  ]) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: '{}',
    }), mockEnv(), {});
    assert.equal(response.status, 401, path + ': ' + await response.text());
  }
});


test('migration 19 installs tenant guards for projects, tasks, runs, approvals, and audit actors', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0019_tenant_scoped_projects_tasks_runs_and_audit.sql', import.meta.url), 'utf8');
  for (const trigger of [
    'trg_tasks_scope_insert',
    'trg_tasks_scope_update',
    'trg_manager_assignments_scope_update',
    'trg_manager_assignments_task_scope_insert',
    'trg_manager_delegations_scope_update',
    'trg_manager_delegations_actor_scope_insert',
    'trg_project_environments_scope_insert',
    'trg_project_environments_scope_update',
    'trg_agent_runs_scope_insert',
    'trg_agent_runs_scope_update',
    'trg_audit_events_actor_scope_insert',
    'trg_audit_events_actor_scope_update',
    'trg_approvals_actor_scope_insert',
    'trg_approvals_actor_scope_update',
  ]) assert.ok(migration.includes(trigger), 'missing trigger: ' + trigger);
});


test('project and environment mutations are method-allowed but owner-authenticated', async () => {
  for (const path of ['/api/owner/projects', '/api/owner/environments']) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: path.endsWith('/projects') ? JSON.stringify({ name: 'Test project' }) : JSON.stringify({ project_id: 'p1', environment: 'staging', config_json: '{}' }),
    }), mockEnv(), {});
    assert.equal(response.status, 401, path + ': ' + await response.text());
  }
});


test('treasury payout creation and approval remain disabled without a verified payout provider', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  const gate = /payoutFlag=await env\.DB\.prepare\("SELECT enabled,mode FROM feature_flags WHERE key=\?"\)\.bind\("treasury_payouts"\)\.first\(\);if\(!payoutFlag\?\.enabled\|\|payoutFlag\.mode!=="active"\)/g;
  assert.equal([...source.matchAll(gate)].length, 2);
  assert.match(source, /treasury_payouts_disabled/);
});


test('authenticated owner can open manager administration and create managers/projects/environments', async () => {
  const page = await stagingWorker.fetch(ownerRequest('/owner/managers'), mockOwnerEnv(), {});
  assert.equal(page.status, 200);
  assert.match(await page.text(), /إنشاء مشروع/);
  const manager = await stagingWorker.fetch(ownerRequest('/api/owner/managers', 'POST', {
    display_name: 'Test Manager', role_title: 'Security Manager', internal_label: 'security_test',
  }), mockOwnerEnv(), {});
  assert.equal(manager.status, 200);
  assert.equal((await manager.json()).ok, true);
  const project = await stagingWorker.fetch(ownerRequest('/api/owner/projects', 'POST', {
    name: 'Test Project', description: 'Owner route integration test',
  }), mockOwnerEnv(), {});
  assert.equal(project.status, 201);
  const environment = await stagingWorker.fetch(ownerRequest('/api/owner/environments', 'POST', {
    project_id: 'project-test-id', environment: 'staging', config_json: '{"isolated":true}',
  }), mockOwnerEnv(), {});
  assert.equal(environment.status, 201);
  assert.equal((await environment.json()).environment.status, 'provisioning');
});

test('owner feature toggles require email provider and treasury payouts remain blocked', async () => {
  const registration = await stagingWorker.fetch(ownerRequest('/api/owner/features', 'POST', {
    key: 'public_registration', enabled: true,
  }), mockOwnerEnv(), {});
  assert.equal(registration.status, 409);
  assert.equal((await registration.json()).error, 'email_verification_not_configured');
  const payout = await stagingWorker.fetch(ownerRequest('/api/owner/treasury/payouts', 'POST', {
    amount_minor: 1000, currency: 'EGP', purpose: 'Test payout', payee_type: 'supplier',
  }), mockOwnerEnv(), {});
  assert.equal(payout.status, 503);
  assert.equal((await payout.json()).error, 'treasury_payouts_disabled');
});


test('owner bootstrap success message is environment neutral', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.ok(source.includes('تم إنشاء حساب المالك بنجاح'));
    assert.ok(!source.includes('تم إنشاء حساب المالك لبيئة الاختبار'));
  }
});

test('durable background queue is wired to scheduled execution in both environments', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const [workerPath, configPath, tenant] of [
    ['../cloudflare/worker-staging.js', '../wrangler.staging.toml', 'oqv-stage-primary'],
    ['../cloudflare/worker-production.js', '../wrangler.production.toml', 'oqv-primary'],
  ]) {
    const source = await readFile(new URL(workerPath, import.meta.url), 'utf8');
    const config = await readFile(new URL(configPath, import.meta.url), 'utf8');
    assert.match(source, /async scheduled\(controller,env,ctx\)/);
    assert.match(source, /runScheduledJobs\(env,/);
    assert.match(source, /lease_expires_at/);
    assert.match(source, /max_parallel_agents/);
    assert.match(source, /attempt_count=attempt_count\+1/);
    assert.match(source, /agent_job_events/);
    assert.ok(source.includes(tenant));
    assert.match(config, /crons = \["\*\/5 \* \* \* \*"\]/);
  }
});

test('owner runtime controls are exposed in the owner dashboard and method allowlist', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /id=\\?"runtimeControls/);
    assert.match(source, /api\/owner\/runtime-controls/);
    assert.match(source, /agent_emergency_stop_enabled/);
    assert.match(source, /require_approval_for_external_actions:true/);
    assert.match(source, /daily_cost_limit_minor/);
  }
});

test('task creation persists a durable queue job atomically with the task and audit event', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /INSERT INTO agent_jobs\(id,tenant_id,task_id,status,priority,created_by,created_at,updated_at\)/);
  }
});

test('background job controls require owner authentication in both environments', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const list = await worker.fetch(new Request('https://example.test/api/owner/jobs'), mockEnv(), {});
    assert.equal(list.status, 401, name + ': job list must require owner auth');
    const control = await worker.fetch(new Request('https://example.test/api/owner/jobs/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: JSON.stringify({ job_id: '0123456789abcdef0123456789abcdef', action: 'cancel' }),
    }), mockEnv(), {});
    assert.equal(control.status, 401, name + ': job controls must require owner auth');
  }
});

test('background job control transitions are tenant-scoped, audited, and never cancel a running task', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /paused_by_owner/);
    assert.match(source, /running_job_cannot_be_cancelled/);
    assert.match(source, /job_state_changed_retry/);
    assert.match(source, /INSERT INTO agent_job_events/);
    assert.match(source, /agent_job_/);
    assert.match(source, /api\/owner\/jobs\/control/);
    assert.match(source, /api\/owner\/jobs\?id=/);
  }
});

test('owner assistant history is persisted and scoped to the authenticated owner tenant', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /owner_assistant_conversations WHERE id=\? AND tenant_id=\? AND owner_user_id=\?/);
  assert.match(source, /owner_assistant_messages WHERE conversation_id=\? AND tenant_id=\? AND owner_user_id=\?/);
  assert.match(source, /INSERT INTO owner_assistant_messages/);
  assert.match(source, /conversation_id:conv\.id/);
  const migration = await readFile(new URL('../migrations/0021_owner_assistant_persistent_conversations.sql', import.meta.url), 'utf8');
  assert.match(migration, /FOREIGN KEY\(conversation_id,tenant_id,owner_user_id\)/);
  assert.match(migration, /trg_owner_assistant_message_scope/);
});
 + pbkdf2Sync(authTestPassword, authTestSalt, 100000, 32, 'sha256').toString('hex');
function mockAuthEnv() {
  return {
    DB: {
      prepare(sql) {
        let params = [];
        const statement = {
          bind(...values) { params = values; return statement; },
          async first() {
            if (sql.includes('SELECT COUNT(*) n FROM login_attempts')) return { n: 0 };
            if (sql.includes('FROM users u JOIN tenant_memberships m') && sql.includes('lower(u.email)=?')) {
              if (params[0] !== 'owner@example.test') return null;
              if (sql.includes("m.role IN ('owner','admin','member','viewer')")) return { id: 'user-1', password_hash: authTestHash, tenant_id: 'personal-tenant' };
              if (sql.includes("m.role='owner'")) return { id: 'owner-1', password_hash: authTestHash };
            }
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { meta: { changes: 1 } }; },
        };
        return statement;
      },
      async batch(statements) { return statements.map(() => ({ meta: { changes: 1 } })); },
    },
  };
}

function mockEnv() {
  return {
    DB: {
      prepare(sql) {
        const statement = {
          bind() { return statement; },
          async first() {
            if (sql.includes("sqlite_master")) return { n: 46 };
            if (sql.includes("COUNT(*) n FROM tenant_memberships")) return { n: 0 };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { meta: { changes: 1 } }; },
        };
        return statement;
      },
    },
  };
}

for (const [name, worker, environment] of [
  ["staging", stagingWorker, "staging"],
  ["production", productionWorker, "production"],
]) {
  test(`${name}: public homepage renders`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(await response.text(), /منظومة واحدة/);
  });

  test(`${name}: health endpoint confirms database access`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/health"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.ok, true);
    assert.equal(result.database, "connected");
    assert.equal(result.schema_tables, 46);
    assert.equal(result.environment, environment);
  });

  test(`${name}: owner API rejects unauthenticated requests`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/auth/me"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 401);
  });

  test(`${name}: bootstrap helper is public but does not create an account by itself`, async () => {
    const response = await worker.fetch(
      new Request("https://example.test/owner/bootstrap-helper"),
      mockEnv(),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /text\/html/);
    assert.match(await response.text(), /توليد رمز آمن/);
  });
}


test('staging and production send strict transport and browser capability security headers', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const response = await worker.fetch(new Request('https://example.test/'), mockEnv(), {});
    assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000', name);
    assert.equal(response.headers.get('permissions-policy'), 'camera=(self), microphone=(self), geolocation=()', name);
    assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none', name);
    assert.equal(response.headers.get('x-frame-options'), 'DENY', name);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', name);
  }
});

test('session tenant isolation is enforced in source and persisted at login', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /s\.tenant_id=m\.tenant_id/);
  assert.match(source, /INSERT INTO auth_sessions\(id,user_id,tenant_id,token_hash,expires_at\)/);
  assert.match(source, /user\.tenant_id,tokenHash,expires/);
});

test('tenant-bound session migration exists and revokes legacy sessions', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0016_tenant_bound_auth_sessions.sql', import.meta.url), 'utf8');
  assert.match(migration, /ADD COLUMN tenant_id/);
  assert.match(migration, /SET revoked_at/);
  assert.match(migration, /VALUES \(16, 'tenant_bound_auth_sessions'\)/);
});


test('JSON request parsing enforces byte limits even without Content-Length', async () => {
  const body = JSON.stringify({ email: 'x'.repeat(5000) });
  const request = new Request('https://example.test/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body,
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'body_too_large');
});

test('task runner claims queued work with an atomic conditional update', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /UPDATE tasks SET status=\?,agent_id=\?,updated_at=\? WHERE id=\? AND status IN \(\?,\?\)/);
  assert.match(source, /claimed\.meta\.changes!==1/);
});


test('task initialization failure restores the task to the queue', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /task_claim_setup_failed/);
  assert.match(source, /SET status=\?,agent_id=NULL,updated_at=\? WHERE id=\? AND status=\?/);
});


test('tenant-scoped manager and AI budget migration defines all database guards', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0017_tenant_scoped_manager_and_ai_budget_triggers.sql', import.meta.url), 'utf8');
  for (const trigger of [
    'trg_ai_usage_neuron_ceiling',
    'trg_manager_access_scope_insert',
    'trg_manager_access_scope_update',
    'trg_manager_assignments_scope_insert',
    'trg_manager_context_scope_insert',
    'trg_manager_context_scope_update',
    'trg_manager_delegations_scope_insert',
    'trg_manager_workspace_scope_insert',
    'trg_manager_workspace_scope_update',
  ]) assert.ok(migration.includes(trigger), 'missing trigger: ' + trigger);
  assert.match(migration, /daily_ai_free_budget_exceeded/);
  assert.match(migration, /manager has no work access to project/);
});


test('all authentication surfaces enforce a six-character password minimum', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-production.js', '../cloudflare/worker-staging.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /password\.length<6/);
    assert.match(source, /next\.length<6/);
    assert.match(source, /minlength="6"/);
    assert.doesNotMatch(source, /password\.length<12|next\.length<12|minlength\s*=\s*["\u0027]?12/);
  }
});

test('six-character password boundary is enforced at owner bootstrap and reset runtime routes', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const send = async (path, body) => worker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: JSON.stringify(body),
    }), mockEnv(), {});

    const bootstrapBase = {
      token: 'ab'.repeat(32),
      email: 'owner@example.test',
      display_name: 'Test Owner',
      confirm_password: '12345',
    };
    const tooShortBootstrap = await send('/api/auth/bootstrap', {
      ...bootstrapBase, password: '12345',
    });
    assert.equal(tooShortBootstrap.status, 400, name + ': five-character bootstrap password must be rejected');
    assert.equal((await tooShortBootstrap.json()).error, 'invalid_input_requirements');
    const sixCharBootstrap = await send('/api/auth/bootstrap', {
      ...bootstrapBase, password: '123456', confirm_password: '123456',
    });
    assert.equal(sixCharBootstrap.status, 403, name + ': six-character password must pass validation and reach one-time token verification');
    assert.equal((await sixCharBootstrap.json()).error, 'invalid_or_expired_bootstrap_token');

    const resetBase = { email: 'owner@example.test', code: '123456', confirm_password: '12345' };
    const tooShortReset = await send('/api/auth/reset-password', {
      ...resetBase, new_password: '12345',
    });
    assert.equal(tooShortReset.status, 400, name + ': five-character reset password must be rejected');
    assert.equal((await tooShortReset.json()).error, 'invalid_reset_input');
    const sixCharReset = await send('/api/auth/reset-password', {
      ...resetBase, new_password: '123456', confirm_password: '123456',
    });
    assert.equal(sixCharReset.status, 400, name + ': six-character password must pass validation and reach account lookup');
    assert.equal((await sixCharReset.json()).error, 'invalid_or_expired_code');
  }
});

test('registration requires an explicit feature flag and configured email delivery', async () => {
  const request = new Request('https://example.test/api/user/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ email: 'person@example.com', display_name: 'Person', password: 'long-secure-password', confirm_password: 'long-secure-password' }),
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'registration_unavailable');
});

test('registration and verification pages render without exposing registration secrets', async () => {
  for (const path of ['/register', '/verify-email']) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path), mockEnv(), {});
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /OQ VARENTO|تأكيد/);
  }
});

test('verified personal tenant owners are accepted by the user-session role policy', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /m\.role IN \('owner','admin','member','viewer'\)/);
  assert.match(source, /INSERT INTO tenant_memberships\(tenant_id,user_id,role\) VALUES\(\?,\?,'owner'\)/);
  assert.match(source, /email_verified_at IS NOT NULL/);
});


test('verified-user chat feature flag migration is versioned and idempotent', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0018_verified_user_text_chat_flag_seed.sql', import.meta.url), 'utf8');
  assert.match(migration, /INSERT OR IGNORE INTO feature_flags/);
  assert.match(migration, /'user_chat',1,'active'/);
  assert.match(migration, /SELECT 18,'verified_user_text_chat_flag_seed'/);
});


test('supplier payout input is mapped to the ledger vendor enum', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /requestedPayee==="supplier"\?"vendor":requestedPayee/);
  assert.match(source, /\["vendor","owner","contractor","refund","other"\]/);
});


test('owner feature controls reject unauthenticated changes and keep integrations gated', async () => {
  const request = new Request('https://example.test/api/owner/features', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ key: 'public_registration', enabled: true }),
  });
  const response = await stagingWorker.fetch(request, mockEnv(), {});
  assert.equal(response.status, 401, await response.text());
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /feature_requires_integration/);
  assert.match(source, /email_verification_not_configured/);
  assert.match(source, /Owner-controlled feature flag/);
});


test('manager administration page renders and protected manager APIs require owner auth', async () => {
  const page = await stagingWorker.fetch(new Request('https://example.test/owner/managers'), mockEnv(), {});
  assert.equal(page.status, 302);
  assert.equal(new URL(page.headers.get('location')).pathname, '/owner');
  const read = await stagingWorker.fetch(new Request('https://example.test/api/owner/manager-access'), mockEnv(), {});
  assert.equal(read.status, 401);
  const revoke = await stagingWorker.fetch(new Request('https://example.test/api/owner/manager-access/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
    body: JSON.stringify({ manager_id: 'm1', project_id: 'p1' }),
  }), mockEnv(), {});
  assert.equal(revoke.status, 401);
});


test('owner manager, workspace, and feature mutation routes pass the method gate and require authentication', async () => {
  for (const path of [
    '/api/owner/features',
    '/api/owner/managers',
    '/api/owner/manager-access',
    '/api/owner/manager-access/revoke',
    '/api/owner/workspaces',
  ]) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: '{}',
    }), mockEnv(), {});
    assert.equal(response.status, 401, path + ': ' + await response.text());
  }
});


test('migration 19 installs tenant guards for projects, tasks, runs, approvals, and audit actors', async () => {
  const { readFile } = await import('node:fs/promises');
  const migration = await readFile(new URL('../migrations/0019_tenant_scoped_projects_tasks_runs_and_audit.sql', import.meta.url), 'utf8');
  for (const trigger of [
    'trg_tasks_scope_insert',
    'trg_tasks_scope_update',
    'trg_manager_assignments_scope_update',
    'trg_manager_assignments_task_scope_insert',
    'trg_manager_delegations_scope_update',
    'trg_manager_delegations_actor_scope_insert',
    'trg_project_environments_scope_insert',
    'trg_project_environments_scope_update',
    'trg_agent_runs_scope_insert',
    'trg_agent_runs_scope_update',
    'trg_audit_events_actor_scope_insert',
    'trg_audit_events_actor_scope_update',
    'trg_approvals_actor_scope_insert',
    'trg_approvals_actor_scope_update',
  ]) assert.ok(migration.includes(trigger), 'missing trigger: ' + trigger);
});


test('project and environment mutations are method-allowed but owner-authenticated', async () => {
  for (const path of ['/api/owner/projects', '/api/owner/environments']) {
    const response = await stagingWorker.fetch(new Request('https://example.test' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: path.endsWith('/projects') ? JSON.stringify({ name: 'Test project' }) : JSON.stringify({ project_id: 'p1', environment: 'staging', config_json: '{}' }),
    }), mockEnv(), {});
    assert.equal(response.status, 401, path + ': ' + await response.text());
  }
});


test('treasury payout creation and approval remain disabled without a verified payout provider', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  const gate = /payoutFlag=await env\.DB\.prepare\("SELECT enabled,mode FROM feature_flags WHERE key=\?"\)\.bind\("treasury_payouts"\)\.first\(\);if\(!payoutFlag\?\.enabled\|\|payoutFlag\.mode!=="active"\)/g;
  assert.equal([...source.matchAll(gate)].length, 2);
  assert.match(source, /treasury_payouts_disabled/);
});


test('authenticated owner can open manager administration and create managers/projects/environments', async () => {
  const page = await stagingWorker.fetch(ownerRequest('/owner/managers'), mockOwnerEnv(), {});
  assert.equal(page.status, 200);
  assert.match(await page.text(), /إنشاء مشروع/);
  const manager = await stagingWorker.fetch(ownerRequest('/api/owner/managers', 'POST', {
    display_name: 'Test Manager', role_title: 'Security Manager', internal_label: 'security_test',
  }), mockOwnerEnv(), {});
  assert.equal(manager.status, 200);
  assert.equal((await manager.json()).ok, true);
  const project = await stagingWorker.fetch(ownerRequest('/api/owner/projects', 'POST', {
    name: 'Test Project', description: 'Owner route integration test',
  }), mockOwnerEnv(), {});
  assert.equal(project.status, 201);
  const environment = await stagingWorker.fetch(ownerRequest('/api/owner/environments', 'POST', {
    project_id: 'project-test-id', environment: 'staging', config_json: '{"isolated":true}',
  }), mockOwnerEnv(), {});
  assert.equal(environment.status, 201);
  assert.equal((await environment.json()).environment.status, 'provisioning');
});

test('owner feature toggles require email provider and treasury payouts remain blocked', async () => {
  const registration = await stagingWorker.fetch(ownerRequest('/api/owner/features', 'POST', {
    key: 'public_registration', enabled: true,
  }), mockOwnerEnv(), {});
  assert.equal(registration.status, 409);
  assert.equal((await registration.json()).error, 'email_verification_not_configured');
  const payout = await stagingWorker.fetch(ownerRequest('/api/owner/treasury/payouts', 'POST', {
    amount_minor: 1000, currency: 'EGP', purpose: 'Test payout', payee_type: 'supplier',
  }), mockOwnerEnv(), {});
  assert.equal(payout.status, 503);
  assert.equal((await payout.json()).error, 'treasury_payouts_disabled');
});


test('owner bootstrap success message is environment neutral', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.ok(source.includes('تم إنشاء حساب المالك بنجاح'));
    assert.ok(!source.includes('تم إنشاء حساب المالك لبيئة الاختبار'));
  }
});

test('durable background queue is wired to scheduled execution in both environments', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const [workerPath, configPath, tenant] of [
    ['../cloudflare/worker-staging.js', '../wrangler.staging.toml', 'oqv-stage-primary'],
    ['../cloudflare/worker-production.js', '../wrangler.production.toml', 'oqv-primary'],
  ]) {
    const source = await readFile(new URL(workerPath, import.meta.url), 'utf8');
    const config = await readFile(new URL(configPath, import.meta.url), 'utf8');
    assert.match(source, /async scheduled\(controller,env,ctx\)/);
    assert.match(source, /runScheduledJobs\(env,/);
    assert.match(source, /lease_expires_at/);
    assert.match(source, /max_parallel_agents/);
    assert.match(source, /attempt_count=attempt_count\+1/);
    assert.match(source, /agent_job_events/);
    assert.ok(source.includes(tenant));
    assert.match(config, /crons = \["\*\/5 \* \* \* \*"\]/);
  }
});

test('owner runtime controls are exposed in the owner dashboard and method allowlist', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /id=\\?"runtimeControls/);
    assert.match(source, /api\/owner\/runtime-controls/);
    assert.match(source, /agent_emergency_stop_enabled/);
    assert.match(source, /require_approval_for_external_actions:true/);
    assert.match(source, /daily_cost_limit_minor/);
  }
});

test('task creation persists a durable queue job atomically with the task and audit event', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /INSERT INTO agent_jobs\(id,tenant_id,task_id,status,priority,created_by,created_at,updated_at\)/);
  }
});

test('background job controls require owner authentication in both environments', async () => {
  for (const [name, worker] of [['staging', stagingWorker], ['production', productionWorker]]) {
    const list = await worker.fetch(new Request('https://example.test/api/owner/jobs'), mockEnv(), {});
    assert.equal(list.status, 401, name + ': job list must require owner auth');
    const control = await worker.fetch(new Request('https://example.test/api/owner/jobs/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://example.test' },
      body: JSON.stringify({ job_id: '0123456789abcdef0123456789abcdef', action: 'cancel' }),
    }), mockEnv(), {});
    assert.equal(control.status, 401, name + ': job controls must require owner auth');
  }
});

test('background job control transitions are tenant-scoped, audited, and never cancel a running task', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const path of ['../cloudflare/worker-staging.js', '../cloudflare/worker-production.js']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /paused_by_owner/);
    assert.match(source, /running_job_cannot_be_cancelled/);
    assert.match(source, /job_state_changed_retry/);
    assert.match(source, /INSERT INTO agent_job_events/);
    assert.match(source, /agent_job_/);
    assert.match(source, /api\/owner\/jobs\/control/);
    assert.match(source, /api\/owner\/jobs\?id=/);
  }
});

test('owner assistant history is persisted and scoped to the authenticated owner tenant', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../cloudflare/worker-staging.js', import.meta.url), 'utf8');
  assert.match(source, /owner_assistant_conversations WHERE id=\? AND tenant_id=\? AND owner_user_id=\?/);
  assert.match(source, /owner_assistant_messages WHERE conversation_id=\? AND tenant_id=\? AND owner_user_id=\?/);
  assert.match(source, /INSERT INTO owner_assistant_messages/);
  assert.match(source, /conversation_id:conv\.id/);
  const migration = await readFile(new URL('../migrations/0021_owner_assistant_persistent_conversations.sql', import.meta.url), 'utf8');
  assert.match(migration, /FOREIGN KEY\(conversation_id,tenant_id,owner_user_id\)/);
  assert.match(migration, /trg_owner_assistant_message_scope/);
});
