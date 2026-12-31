import { describe, expect, it } from "vitest";
import { createSafeExternalOpenDescriptor } from "../packages/sdk/src/safe-external-link";

describe("safe external navigation", () => {
  it("permits an exact allowlisted HTTPS host and requires external, non-embedded, HITL navigation", () => {
    expect(createSafeExternalOpenDescriptor("https://accounts.google.com/o/oauth2/v2/auth?client_id=test")).toEqual({
      href: "https://accounts.google.com/o/oauth2/v2/auth?client_id=test",
      target: "_blank",
      rel: "noopener noreferrer",
      embedded: false,
      requiresHITL: true
    });
  });

  it.each([
    "http://accounts.google.com/",
    "https://accounts.google.com.evil.example/",
    "https://user:pass@accounts.google.com/",
    "https://127.0.0.1/",
    "https://localhost/",
    "javascript:alert(1)",
    "data:text/html,hello",
    "https://accounts.google.com:444/"
  ])("blocks unsafe or non-allowlisted URL %s", (url) => {
    expect(() => createSafeExternalOpenDescriptor(url)).toThrow();
  });

  it("does not treat subdomains as allowlisted by suffix matching", () => {
    expect(() => createSafeExternalOpenDescriptor("https://evil.accounts.google.com/")).toThrow();
  });
});
