export type PushStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export type PushRole = "user" | "owner";
export type PushProvider = "EXPO" | "FCM" | "APNS";
export interface PushMessage {
  id: string;
  role: PushRole;
  channelId: "user_tasks_channel" | "owner_critical_alerts";
  title: string;
  body: string;
  data: Readonly<Record<string, string>>;
  priority: "normal" | "high" | "max";
  createdAt: string;
}
export interface PushDevice { role: PushRole; token: string; provider: PushProvider; }
export interface PushAdapter {
  readonly provider: PushProvider;
  readonly status: PushStatus;
  send(device: PushDevice, message: PushMessage): Promise<{ accepted: boolean; providerId?: string }>;
}
export interface PushDeliveryResult { status: PushStatus; accepted: boolean; channelId: PushMessage["channelId"]; provider: PushProvider | "NONE"; }
export class PushPolicyError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = "PushPolicyError"; }
}
const ownerSensitivePattern = /owner|approval|kill.?switch|security|vulnerability|patch|employee|موفق|موافقة|مالك|أمني|ثغرة|رقعة/i;
const id = (): string => "push-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
export class MockPushAdapter implements PushAdapter {
  readonly status = "SANDBOX_MOCK" as const;
  constructor(readonly provider: PushProvider = "EXPO") {}
  async send(device: PushDevice, message: PushMessage): Promise<{ accepted: boolean; providerId: string }> {
    if (device.role !== message.role) throw new PushPolicyError("PUSH_ROLE_MISMATCH", "Push message and device roles must match.");
    return { accepted: true, providerId: "mock-" + message.id };
  }
}
export class PushNotificationService {
  private readonly adapter: PushAdapter;
  readonly status: PushStatus;
  constructor(adapter?: PushAdapter) {
    this.adapter = adapter ?? new MockPushAdapter();
    this.status = this.adapter.status;
  }
  async sendUserTask(device: PushDevice, input: { title: string; body: string; taskId: string }): Promise<PushDeliveryResult> {
    if (device.role !== "user") throw new PushPolicyError("USER_DEVICE_REQUIRED", "User tasks can only be sent to a user device.");
    if (ownerSensitivePattern.test(input.title + " " + input.body)) throw new PushPolicyError("OWNER_CONTENT_BLOCKED", "Owner-sensitive content cannot be sent through the user notification channel.");
    return this.deliver(device, {
      id: id(), role: "user", channelId: "user_tasks_channel", title: input.title, body: input.body,
      data: Object.freeze({ type: "user_task", taskId: input.taskId }), priority: "normal", createdAt: new Date().toISOString()
    });
  }
  async sendOwnerCritical(device: PushDevice, input: { title: string; body: string; category: "security_employee_23" | "pending_approval" | "emergency"; referenceId: string }): Promise<PushDeliveryResult> {
    if (device.role !== "owner") throw new PushPolicyError("OWNER_DEVICE_REQUIRED", "Critical owner alerts can only be sent to an owner device.");
    return this.deliver(device, {
      id: id(), role: "owner", channelId: "owner_critical_alerts", title: input.title, body: input.body,
      data: Object.freeze({ type: "owner_critical", category: input.category, referenceId: input.referenceId }),
      priority: "max", createdAt: new Date().toISOString()
    });
  }
  private async deliver(device: PushDevice, message: PushMessage): Promise<PushDeliveryResult> {
    if (!device.token.trim()) throw new PushPolicyError("PUSH_TOKEN_REQUIRED", "A device token is required.");
    if (device.role !== message.role) throw new PushPolicyError("PUSH_ROLE_MISMATCH", "Notification channel isolation failed.");
    if (device.provider !== this.adapter.provider) throw new PushPolicyError("PUSH_PROVIDER_MISMATCH", "The selected push adapter does not match the device provider.");
    const result = await this.adapter.send(device, message);
    return { status: this.adapter.status, accepted: result.accepted, channelId: message.channelId, provider: this.adapter.provider };
  }
}
export class ExpoPushAdapter implements PushAdapter {
  readonly provider = "EXPO" as const;
  readonly status = "BETA_STAGING" as const;
  constructor(private readonly sendRequest: (token: string, payload: unknown) => Promise<boolean>) {}
  async send(device: PushDevice, message: PushMessage): Promise<{ accepted: boolean }> {
    if (device.provider !== "EXPO") throw new PushPolicyError("PUSH_PROVIDER_MISMATCH", "Expo adapter received a non-Expo device.");
    return { accepted: await this.sendRequest(device.token, { to: device.token, title: message.title, body: message.body, channelId: message.channelId, priority: message.priority === "max" ? "high" : message.priority, data: message.data }) };
  }
}
export class FcmPushAdapter implements PushAdapter {
  readonly provider = "FCM" as const;
  readonly status = "BETA_STAGING" as const;
  constructor(private readonly sendRequest: (token: string, payload: unknown) => Promise<boolean>) {}
  async send(device: PushDevice, message: PushMessage): Promise<{ accepted: boolean }> {
    if (device.provider !== "FCM") throw new PushPolicyError("PUSH_PROVIDER_MISMATCH", "FCM adapter received a non-FCM device.");
    return { accepted: await this.sendRequest(device.token, { message: { token: device.token, notification: { title: message.title, body: message.body }, data: message.data, android: { priority: message.priority === "max" ? "high" : "normal", notification: { channel_id: message.channelId } } } }) };
  }
}
export class ApnsPushAdapter implements PushAdapter {
  readonly provider = "APNS" as const;
  readonly status = "BETA_STAGING" as const;
  constructor(private readonly sendRequest: (token: string, payload: unknown) => Promise<boolean>) {}
  async send(device: PushDevice, message: PushMessage): Promise<{ accepted: boolean }> {
    if (device.provider !== "APNS") throw new PushPolicyError("PUSH_PROVIDER_MISMATCH", "APNs adapter received a non-APNs device.");
    return { accepted: await this.sendRequest(device.token, { deviceToken: device.token, aps: { alert: { title: message.title, body: message.body }, sound: "default", "interruption-level": message.priority === "max" ? "critical" : "active" }, channelId: message.channelId, data: message.data }) };
  }
}
export const PUSH_POLICY = Object.freeze({ defaultStatus: "SANDBOX_MOCK" as PushStatus, userChannel: "user_tasks_channel", ownerChannel: "owner_critical_alerts", ownerPriority: "max", preventOwnerContentOnUserDevice: true });
