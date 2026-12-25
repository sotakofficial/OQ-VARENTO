import { describe, expect, it } from "vitest";
import worker from "../src/index";

describe("OQ VARENTO Worker foundation", () => {
  it("returns a health response with security headers", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/health"),
      { APP_ENV: "test" },
      {} as ExecutionContext,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.json()).toMatchObject({
      ok: true,
      service: "oq-varento-core",
      environment: "test",
    });
  });

  it("does not expose unknown routes", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/private"),
      {},
      {} as ExecutionContext,
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: "NOT_FOUND" });
  });
});
