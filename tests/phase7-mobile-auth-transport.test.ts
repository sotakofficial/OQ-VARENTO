import { describe, expect, it, vi } from "vitest";
import { createFetchTransport, MemoryMobileStore, MobileAuthClient, MobileAuthError } from "../packages/sdk/src/mobile-auth-client";

describe("mobile HTTPS auth transport", () => {
  it("uses the owner login realm and persists the signed response", async () => {
    const transport = vi.fn(async () => ({
      status: 200,
      body: {
        accessToken: "header.payload.signature", issuer: "oq-owner-auth", audience: "oq-owner-apps",
        subject: "owner-1", expiresAt: new Date(Date.now() + 60_000).toISOString()
      }
    }));
    const storage = new MemoryMobileStore();
    const auth = new MobileAuthClient({ role: "owner", storage, transport, apiOrigin: "https://staging.example" });
    const session = await auth.login("Owner@example.com", "password");
    expect(transport).toHaveBeenCalledWith(expect.objectContaining({
      method: "POST", path: "/api/auth/login",
      headers: expect.objectContaining({ Origin: "https://staging.example" })
    }));
    expect(session.issuer).toBe("oq-owner-auth");
    expect((await auth.restoreSession())?.accessToken).toBe("header.payload.signature");
  });

  it("refuses login without a configured real transport", async () => {
    const auth = new MobileAuthClient({ role: "owner", storage: new MemoryMobileStore() });
    await expect(auth.login("owner@example.com", "password")).rejects.toMatchObject({ code: "LIVE_TRANSPORT_REQUIRED" });
  });

  it("refuses insecure remote API origins", () => {
    expect(() => createFetchTransport("http://api.example.com")).toThrowError(MobileAuthError);
    expect(() => createFetchTransport("not a URL")).toThrowError(MobileAuthError);
  });
});
