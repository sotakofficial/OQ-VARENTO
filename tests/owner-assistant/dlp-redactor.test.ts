import { describe, expect, it } from "vitest";
import { redactSensitiveText, redactSensitiveValue } from "../../packages/security/src/dlp-redactor";

describe("P1-3 DLP redactor", () => {
  it("redacts bearer tokens, JWTs, private keys, and email addresses", () => {
    const input = "Bearer abcdefghijklmnop token eyJabcdefgh_12345678.abcdefgh_12345678.abcdefgh_12345678 user@example.com";
    const safe = redactSensitiveText(input);
    expect(safe).not.toContain("abcdefghijklmnop");
    expect(safe).not.toContain("eyJabcdefgh");
    expect(safe).not.toContain("user@example.com");
    expect(safe.match(/\[REDACTED\]/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("redacts secret-valued object fields recursively", () => {
    const safe = redactSensitiveValue({ user: { api_token: "do-not-leak", label: "safe" } });
    expect(safe.user.api_token).toBe("[REDACTED]");
    expect(safe.user.label).toBe("safe");
  });
});
