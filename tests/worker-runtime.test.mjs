import test from "node:test";
import assert from "node:assert/strict";
import stagingWorker from "../cloudflare/worker-staging.js";
import productionWorker from "../cloudflare/worker-production.js";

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
