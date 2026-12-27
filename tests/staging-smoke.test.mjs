import test from "node:test";
import assert from "node:assert/strict";
import { runStagingSmoke } from "../scripts/staging-smoke.mjs";

const pages = new Map([
  ["/api/health", { ok: true, database: "connected", environment: "staging" }],
  ["/", "منظومة واحدة"],
  ["/manifest.webmanifest", { name: "OQ VARENTO Staging", start_url: "/" }],
  ["/register", "إنشاء حساب"],
  ["/verify-email", "تأكيد البريد"],
  ["/api/public-config", { environment: "staging", registration: "closed" }]
]);

test("manual staging smoke accepts any supplied staging origin and performs read-only GETs", async () => {
  const calls = [];
  const fakeFetch = async (url, options) => {
    const path = new URL(url).pathname;
    calls.push({ path, method: options.method });
    const value = pages.get(path);
    assert.notEqual(value, undefined, "unexpected endpoint " + path);
    return {
      ok: true,
      status: 200,
      async json() { return value; },
      async text() { return value; }
    };
  };
  const result = await runStagingSmoke("https://staging.example.invalid/custom-prefix", fakeFetch);
  assert.equal(result.ok, true);
  assert.equal(result.origin, "https://staging.example.invalid");
  assert.equal(calls.length, 7);
  assert.ok(calls.every((call) => call.method === "GET"));
});

test("manual staging smoke rejects non-Staging health and missing base URL", async () => {
  await assert.rejects(() => runStagingSmoke(undefined), /STAGING_BASE_URL is required/);
  await assert.rejects(() => runStagingSmoke("https://prod.example.invalid", async () => ({
    ok: true, status: 200, async json() { return { ok: true, database: "connected", environment: "production" }; },
    async text() { return ""; }
  })), /Target does not identify itself as Staging/);
});
