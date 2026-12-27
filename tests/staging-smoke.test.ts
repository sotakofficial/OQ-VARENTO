import { describe, expect, it } from "vitest";
import { runStagingSmoke } from "../scripts/staging-smoke.mjs";

const fixtures = new Map<string, unknown>([
  ["/api/health", { ok: true, database: "connected", environment: "staging" }],
  ["/", "منظومة واحدة"],
  ["/manifest.webmanifest", { name: "OQ VARENTO Staging", start_url: "/" }],
  ["/register", "إنشاء حساب"],
  ["/verify-email", "تأكيد البريد"],
  ["/api/public-config", { environment: "staging", registration: "closed" }]
] as Array<[string, unknown]>);

describe("manual Staging Smoke", () => {
  it("accepts a caller-supplied staging origin and performs read-only GET requests", async () => {
    const calls: Array<{ path: string; method: string }> = [];
    const fakeFetch = async (url: URL | RequestInfo, options?: RequestInit) => {
      const path = new URL(String(url)).pathname;
      calls.push({ path, method: String(options?.method) });
      const value = fixtures.get(path);
      expect(value).toBeDefined();
      return {
        ok: true, status: 200,
        async json() { return value; },
        async text() { return value; }
      } as Response;
    };
    const result = await runStagingSmoke("https://staging.example.invalid", fakeFetch as typeof fetch);
    expect(result.ok).toBe(true);
    expect(result.origin).toBe("https://staging.example.invalid");
    expect(calls).toHaveLength(6);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  it("rejects a missing URL, production health, and HTTP remote targets", async () => {
    await expect(runStagingSmoke(undefined)).rejects.toThrow("STAGING_BASE_URL is required");
    await expect(runStagingSmoke("https://prod.example.invalid", (async () => ({
      ok: true, status: 200,
      async json() { return { ok: true, database: "connected", environment: "production" }; },
      async text() { return ""; }
    })) as unknown as typeof fetch)).rejects.toThrow("Target does not identify itself as Staging");
    await expect(runStagingSmoke("http://staging.example.invalid")).rejects.toThrow("must use HTTPS");
  });
});
