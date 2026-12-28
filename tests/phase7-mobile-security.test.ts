import { describe, expect, it } from "vitest";
import { MobileAuthClient, MemoryMobileStore, MobileAuthError } from "../packages/sdk/src/mobile-auth-client";
import { PushNotificationService, PushPolicyError, MockPushAdapter } from "../packages/sdk/src/push-notifications";

describe("Phase 7 mobile authentication isolation", () => {
  it("isolates user and owner storage realms and denies owner routes to users", async () => {
    const store = new MemoryMobileStore();
    const user = new MobileAuthClient({
      role: "user", storage: store,
      transport: async () => ({ status: 200, body: {} }),
    });
    const owner = new MobileAuthClient({ role: "owner", storage: store });
    await user.acceptLoginResponse({
      accessToken: "server-issued-user.jwt", issuer: "oq-user-auth", audience: "oq-user-apps",
      subject: "user-a", expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    await owner.acceptSession({ accessToken: "owner.jwt.test", issuer: "oq-owner-auth", audience: "oq-owner-apps", subject: "owner-a", expiresAt: new Date(Date.now() + 60_000).toISOString(), mfaVerified: false });
    expect(await store.getItem("oq:user:session:v1")).not.toBeNull();
    expect(await store.getItem("oq:owner:session:v1")).not.toBeNull();
    await expect(user.request("GET", "/api/v1/owner/approvals")).rejects.toMatchObject({ code: "USER_OWNER_ROUTE_FORBIDDEN" });
    await expect(owner.request("GET", "/api/v1/user/tasks")).rejects.toMatchObject({ code: "OWNER_USER_ROUTE_FORBIDDEN" });
  });

  it("requires fresh owner step-up for approvals, kill switch and policy writes", async () => {
    let now = Date.now();
    const owner = new MobileAuthClient({ role: "owner", storage: new MemoryMobileStore(), now: () => now, transport: async () => ({ status: 200, body: {} }) });
    await owner.acceptSession({ accessToken: "owner.jwt.test", issuer: "oq-owner-auth", audience: "oq-owner-apps", subject: "owner-a", expiresAt: new Date(now + 60 * 60 * 1000).toISOString(), mfaVerified: false });
    await owner.request("GET", "/api/v1/owner/approvals");
    await expect(owner.request("POST", "/api/v1/owner/approvals/decision", { id: "APR-1" })).rejects.toMatchObject({ code: "STEP_UP_REQUIRED" });
    await expect(owner.verifyStepUp({ type: "totp", code: "mock-2fa" })).rejects.toMatchObject({ code: "STEP_UP_PROOF_INVALID" });
    await expect(owner.request("POST", "/api/v1/owner/approvals/decision", { id: "APR-1" })).rejects.toMatchObject({ code: "STEP_UP_REQUIRED" });
    now += 6 * 60 * 1000;
    await expect(owner.request("POST", "/api/v1/owner/kill-switch", { active: true })).rejects.toMatchObject({ code: "STEP_UP_REQUIRED" });
  });

  it("rejects sessions issued for a different auth realm", async () => {
    const user = new MobileAuthClient({ role: "user", storage: new MemoryMobileStore() });
    await expect(user.acceptSession({ accessToken: "x", issuer: "oq-owner-auth", audience: "oq-owner-apps", subject: "owner", expiresAt: new Date(Date.now() + 60000).toISOString(), mfaVerified: true })).rejects.toMatchObject({ code: "SESSION_SCOPE_MISMATCH" });
  });
});

describe("Phase 7 push notification isolation", () => {
  it("routes personal task notifications only to user channel", async () => {
    const service = new PushNotificationService();
    const result = await service.sendUserTask({ role: "user", token: "user-token", provider: "EXPO" }, { title: "مهمة جديدة", body: "راجع خطة المحتوى", taskId: "TASK-1" });
    expect(result.channelId).toBe("user_tasks_channel");
    expect(result.status).toBe("SANDBOX_MOCK");
    await expect(service.sendUserTask({ role: "owner", token: "owner-token", provider: "EXPO" }, { title: "مهمة", body: "نص", taskId: "TASK-2" })).rejects.toBeInstanceOf(PushPolicyError);
  });

  it("blocks owner-sensitive notification content from user devices and prioritizes owner alerts", async () => {
    const service = new PushNotificationService();
    await expect(service.sendUserTask({ role: "user", token: "user-token", provider: "EXPO" }, { title: "موافقة مالك معلقة", body: "تنبيه أمني", taskId: "TASK-3" })).rejects.toMatchObject({ code: "OWNER_CONTENT_BLOCKED" });
    const ownerService = new PushNotificationService(new MockPushAdapter("FCM"));
    const result = await ownerService.sendOwnerCritical({ role: "owner", token: "owner-token", provider: "FCM" }, { title: "تنبيه الموظف الأمني #23", body: "توجد نتيجة فحص جديدة", category: "security_employee_23", referenceId: "SEC-23" });
    expect(result.channelId).toBe("owner_critical_alerts");
    expect(result.provider).toBe("FCM");
  });
});
