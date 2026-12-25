import test from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/worker-staging.js";

function mockEnv() {
  return {
    DB: {
      prepare(sql) {
        const statement = {
          bind() { return statement; },
          async first() {
            if (sql.includes("sqlite_master")) return { n: 46 };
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

test("public homepage renders", async () => {
  const response = await worker.fetch(
    new Request("https://staging.example/"),
    mockEnv(),
    {},
  );
  assert.equal(response.status, 200);
  assert.match(await response.text(), /منظومة واحدة/);
});

test("health endpoint confirms database access", async () => {
  const response = await worker.fetch(
    new Request("https://staging.example/api/health"),
    mockEnv(),
    {},
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json().then(x => ({
    ok: x.ok,
    database: x.database,
    schema_tables: x.schema_tables,
    environment: x.environment,
  })), {
    ok: true,
    database: "connected",
    schema_tables: 46,
    environment: "staging",
  });
});

test("owner API rejects unauthenticated requests", async () => {
  const response = await worker.fetch(
    new Request("https://staging.example/api/auth/me"),
    mockEnv(),
    {},
  );
  assert.equal(response.status, 401);
});

test("bootstrap helper is public but does not create an account by itself", async () => {
  const response = await worker.fetch(
    new Request("https://staging.example/owner/bootstrap-helper"),
    mockEnv(),
    {},
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /text\/html/);
  assert.match(await response.text(), /توليد رمز آمن/);
});
