import { assertApiPathForRole, isStepUpProtectedOwnerRoute, OWNER_API, USER_API, type ApiMethod, type StepUpProof, type ConversationListResponse, type ConversationCreateResponse, type ConversationMessagesResponse, type ConversationSendResponse, type UserAssistantChatResponse } from "./api-contracts";

export type MobileFeatureStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export type MobileRole = "user" | "owner";
export type MobileEnvironment = "LIVE" | "SANDBOX_MOCK";
export type UserScope = Readonly<{ role: "user"; issuer: "oq-user-auth"; audience: "oq-user-apps"; storageNamespace: "oq:user:" }>;
export type OwnerScope = Readonly<{ role: "owner"; issuer: "oq-owner-auth"; audience: "oq-owner-apps"; storageNamespace: "oq:owner:" }>;
export type MobileScope = UserScope | OwnerScope;
export interface MobileSession {
  accessToken: string;
  refreshToken?: string;
  issuer: MobileScope["issuer"];
  audience: MobileScope["audience"];
  subject: string;
  expiresAt: string;
  mfaVerified: boolean;
  stepUpVerifiedUntil?: string;
}
export interface MobileKeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}
export interface MobileHttpRequest {
  method: ApiMethod;
  path: string;
  headers: Readonly<Record<string, string>>;
  body?: string;
}
export interface MobileHttpResponse { status: number; body: unknown; }
export type MobileTransport = (request: MobileHttpRequest) => Promise<MobileHttpResponse>;
export interface MobileAuthOptions {
  feedbackAdapter?: import("./api-contracts").MessageFeedbackAdapter;
  voiceProvider?: import("./api-contracts").OqVarentoVoiceProvider;
  role: MobileRole;
  storage: MobileKeyValueStore;
  transport?: MobileTransport;
  allowSandbox?: boolean;
  now?: () => number;
}
export class MobileAuthError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = "MobileAuthError"; }
}
const USER_SCOPE: UserScope = Object.freeze({ role: "user", issuer: "oq-user-auth", audience: "oq-user-apps", storageNamespace: "oq:user:" });
const OWNER_SCOPE: OwnerScope = Object.freeze({ role: "owner", issuer: "oq-owner-auth", audience: "oq-owner-apps", storageNamespace: "oq:owner:" });
const parseSession = (raw: string | null): MobileSession | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as MobileSession;
    if (!value.accessToken || !value.subject || !value.expiresAt) return null;
    return value;
  } catch { return null; }
};
export class MobileAuthClient {
  readonly scope: MobileScope;
  readonly environment: MobileEnvironment;
  get voiceProvider(): import("./api-contracts").OqVarentoVoiceProvider | undefined { return this.options.voiceProvider; }
  private readonly now: () => number;
  private readonly sessionKey: string;
  private session: MobileSession | null = null;
  constructor(private readonly options: MobileAuthOptions) {
    this.scope = options.role === "owner" ? OWNER_SCOPE : USER_SCOPE;
    this.environment = options.transport ? "LIVE" : "SANDBOX_MOCK";
    this.now = options.now ?? Date.now;
    this.sessionKey = this.scope.storageNamespace + "session:v1";
  }
  async restoreSession(): Promise<MobileSession | null> {
    const candidate = parseSession(await this.options.storage.getItem(this.sessionKey));
    if (!candidate) { this.session = null; return null; }
    this.assertSessionScope(candidate);
    if (Date.parse(candidate.expiresAt) <= this.now()) { await this.clearSession(); return null; }
    this.session = candidate;
    return candidate;
  }
  async establishSandboxSession(subject: string): Promise<MobileSession> {
    if (String(this.scope.role) === "owner") throw new MobileAuthError("OWNER_LIVE_AUTH_REQUIRED", "Owner authentication never accepts Sandbox sessions.");
    if (this.options.transport || this.options.allowSandbox === false || this.scope.role === "user") throw new MobileAuthError("LIVE_AUTH_REQUIRED", "Sandbox sessions are disabled for this client; use a server-issued JWT.");
    if (!subject.trim()) throw new MobileAuthError("SUBJECT_REQUIRED", "A non-empty subject is required.");
    const session: MobileSession = {
      accessToken: "sandbox." + this.scope.role + "." + subject.trim(),
      issuer: this.scope.issuer, audience: this.scope.audience, subject: subject.trim(),
      expiresAt: new Date(this.now() + 60 * 60 * 1000).toISOString(), mfaVerified: false
    };
    this.session = session;
    await this.options.storage.setItem(this.sessionKey, JSON.stringify(session));
    return session;
  }
  async acceptSession(session: MobileSession): Promise<void> {
    this.assertSessionScope(session);
    const expiresAt = Date.parse(session.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= this.now()) throw new MobileAuthError("SESSION_EXPIRED", "The supplied session expiry is invalid or has expired.");
    if (!session.accessToken || !session.subject) throw new MobileAuthError("SESSION_INVALID", "A signed access token and subject are required.");
    this.session = session;
    await this.options.storage.setItem(this.sessionKey, JSON.stringify(session));
  }

  async loginWithPassword(email: string, password: string): Promise<MobileSession> {
    if (this.scope.role !== "user") throw new MobileAuthError("USER_LOGIN_ONLY", "Password login is exposed here only for the mobile-user application.");
    if (!this.options.transport) throw new MobileAuthError("LIVE_TRANSPORT_REQUIRED", "Configure the live API base URL before signing in.");
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) throw new MobileAuthError("CREDENTIALS_REQUIRED", "Email and password are required.");
    const response = await this.options.transport({
      method: "POST",
      path: "/api/user/auth/login",
      headers: { "Content-Type": "application/json", "X-Client-Role": "user" },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });
    if (response.status < 200 || response.status >= 300) {
      throw new MobileAuthError("LOGIN_REJECTED", "The authentication server rejected the login (HTTP " + response.status + ").");
    }
    return this.acceptLoginResponse(response.body);
  }

  async login(email: string, password: string): Promise<MobileSession> {
    if (this.scope.role !== "owner") throw new MobileAuthError("OWNER_ONLY", "This login flow is restricted to the owner application.");
    if (!this.options.transport) throw new MobileAuthError("LIVE_AUTH_REQUIRED", "A live API transport is required for owner authentication.");
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || password.length > 128) throw new MobileAuthError("LOGIN_INPUT_INVALID", "Valid owner credentials are required.");
    const response = await this.options.transport({ method: "POST", path: "/api/auth/login", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: normalizedEmail, password }) });
    if (response.status < 200 || response.status >= 300) throw new MobileAuthError("LOGIN_REJECTED", "The server rejected owner credentials (HTTP " + response.status + ").");
    return this.acceptLoginResponse(response.body);
  }

  async acceptLoginResponse(value: unknown): Promise<MobileSession> {
    if (!value || typeof value !== "object") {
      throw new MobileAuthError("LOGIN_RESPONSE_INVALID", "The authentication service did not return a session object.");
    }
    const response = value as Partial<MobileSession>;
    if (typeof response.accessToken !== "string" || !response.accessToken
        || typeof response.issuer !== "string" || typeof response.audience !== "string"
        || typeof response.subject !== "string" || typeof response.expiresAt !== "string") {
      throw new MobileAuthError("LOGIN_RESPONSE_INVALID", "A signed access token, issuer, audience, subject and expiry are required.");
    }
    const session: MobileSession = {
      accessToken: response.accessToken,
      issuer: response.issuer as MobileScope["issuer"],
      audience: response.audience as MobileScope["audience"],
      subject: response.subject,
      expiresAt: response.expiresAt,
      mfaVerified: false
    };
    await this.acceptSession(session);
    return session;
  }
  async clearSession(): Promise<void> { this.session = null; await this.options.storage.removeItem(this.sessionKey); }
  async request<T>(method: ApiMethod, path: string, body?: unknown): Promise<{ status: MobileFeatureStatus; data: T }> {
    try { assertApiPathForRole(this.scope.role, path); }
    catch (error) {
      const code = this.scope.role === "user" && path.startsWith("/api/v1/owner/") ? "USER_OWNER_ROUTE_FORBIDDEN" : this.scope.role === "owner" && path.startsWith("/api/v1/user/") ? "OWNER_USER_ROUTE_FORBIDDEN" : "INVALID_API_PATH";
      throw new MobileAuthError(code, error instanceof Error ? error.message : "API route rejected.");
    }
    const session = await this.requireSession();
    if (this.scope.role === "owner" && isStepUpProtectedOwnerRoute(method, path)) this.assertStepUp(session);
    if (!this.options.transport) {
      if (this.options.allowSandbox === false || this.scope.role === "user" || this.scope.role === "owner") throw new MobileAuthError("OWNER_LIVE_AUTH_REQUIRED", "Owner API requests cannot use Sandbox or mock fallback.");
      return { status: "SANDBOX_MOCK", data: this.mockResponse<T>(method, path, body) };
    }
    const response = await this.options.transport({
      method, path,
      headers: { Authorization: "Bearer " + session.accessToken, "X-Auth-Issuer": this.scope.issuer, "X-Auth-Audience": this.scope.audience, "X-Client-Role": this.scope.role, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    if (response.status < 200 || response.status >= 300) throw new MobileAuthError("API_REQUEST_FAILED", "The API request failed with status " + response.status + ".");
    return { status: "LIVE", data: response.body as T };
  }
  async submitMessageFeedback(event: import("./api-contracts").MessageFeedbackEvent): Promise<"SENT" | "LOCAL_ONLY"> {
    if (event.role !== "assistant" || !String(event.messageId || "").trim()) return "LOCAL_ONLY";
    if (!this.options.feedbackAdapter) return "LOCAL_ONLY";
    await this.options.feedbackAdapter(event);
    return "SENT";
  }
  async listConversations(): Promise<{ status: MobileFeatureStatus; data: ConversationListResponse }> {
    return this.request<ConversationListResponse>("GET", USER_API.conversations);
  }
  async createConversation(title = "محادثة جديدة"): Promise<{ status: MobileFeatureStatus; data: ConversationCreateResponse }> {
    return this.request<ConversationCreateResponse>("POST", USER_API.conversations, { title });
  }
  async getConversationMessages(conversationId: string): Promise<{ status: MobileFeatureStatus; data: ConversationMessagesResponse }> {
    return this.request<ConversationMessagesResponse>("GET", USER_API.conversationMessages(conversationId));
  }
  async sendPersonalAssistantMessage(conversationId: string, content: string): Promise<{ status: MobileFeatureStatus; data: UserAssistantChatResponse }> {
    const trimmed = content.trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(conversationId) || !trimmed || trimmed.length > 5000) throw new MobileAuthError("MESSAGE_INVALID", "A valid conversation and 1–5000 characters are required.");
    return this.request<UserAssistantChatResponse>("POST", USER_API.personalAssistantChat, { message: trimmed, conversation_id: conversationId, mode: "conversation" });
  }
  async sendConversationMessage(conversationId: string, content: string): Promise<{ status: MobileFeatureStatus; data: ConversationSendResponse }> {
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > 16000) throw new MobileAuthError("MESSAGE_INVALID", "A message must contain 1–16000 characters.");
    return this.request<ConversationSendResponse>("POST", USER_API.conversationMessages(conversationId), { content: trimmed, modality: "text" });
  }
  async verifyStepUp(proof: StepUpProof): Promise<void> {
    if (this.scope.role !== "owner") throw new MobileAuthError("OWNER_ONLY", "Step-up authentication is restricted to the owner application.");
    if (!this.options.transport) throw new MobileAuthError("LIVE_STEP_UP_REQUIRED", "A local or sample proof cannot verify owner 2FA. Configure the live server transport.");
    this.validateStepUpProof(proof);
    const session = await this.requireSession();
    const response = await this.options.transport({
      method: "POST", path: OWNER_API.stepUp,
      headers: { Authorization: "Bearer " + session.accessToken, "X-Auth-Issuer": this.scope.issuer, "X-Auth-Audience": this.scope.audience, "X-Client-Role": "owner", "Content-Type": "application/json" },
      body: JSON.stringify(proof)
    });
    if (response.status < 200 || response.status >= 300) throw new MobileAuthError("STEP_UP_REJECTED", "The server rejected the second-factor verification.");
    const result = response.body as { stepUpVerifiedUntil?: string };
    if (!result.stepUpVerifiedUntil || Date.parse(result.stepUpVerifiedUntil) <= this.now()) throw new MobileAuthError("STEP_UP_RESPONSE_INVALID", "The server did not return a valid step-up expiry.");
    const updated: MobileSession = { ...session, mfaVerified: true, stepUpVerifiedUntil: result.stepUpVerifiedUntil };
    this.session = updated;
    await this.options.storage.setItem(this.sessionKey, JSON.stringify(updated));
  }
  private validateStepUpProof(proof: StepUpProof): void {
    if (proof.type === "totp") {
      if (!/^\d{6,8}$/.test(proof.code)) throw new MobileAuthError("STEP_UP_PROOF_INVALID", "A numeric TOTP code is required.");
      return;
    }
    if (!proof.challengeId || !proof.credentialId || !proof.clientDataJSON || !proof.authenticatorData || !proof.signature) {
      throw new MobileAuthError("STEP_UP_PROOF_INVALID", "A complete WebAuthn assertion is required.");
    }
  }
  private assertStepUp(session: MobileSession): void {
    if (!session.mfaVerified || !session.stepUpVerifiedUntil || Date.parse(session.stepUpVerifiedUntil) <= this.now()) {
      throw new MobileAuthError("STEP_UP_REQUIRED", "A fresh server-verified owner Step-up 2FA verification is required.");
    }
  }
  private assertSessionScope(session: MobileSession): void {
    if (session.issuer !== this.scope.issuer || session.audience !== this.scope.audience) {
      throw new MobileAuthError("SESSION_SCOPE_MISMATCH", "Issuer or audience does not match this application's isolated authentication realm.");
    }
  }
  private async requireSession(): Promise<MobileSession> {
    const session = this.session ?? await this.restoreSession();
    if (!session) throw new MobileAuthError("AUTH_REQUIRED", "Authenticate before making API requests.");
    if (Date.parse(session.expiresAt) <= this.now()) throw new MobileAuthError("SESSION_EXPIRED", "The session has expired.");
    this.assertSessionScope(session);
    return session;
  }
  private mockResponse<T>(method: string, path: string, body: unknown): T {
    return { mode: "SANDBOX_MOCK", role: this.scope.role, issuer: this.scope.issuer, audience: this.scope.audience, method, path, accepted: true, body: body ?? null, generatedAt: new Date(this.now()).toISOString() } as T;
  }
}
export class MemoryMobileStore implements MobileKeyValueStore {
  private readonly values = new Map<string, string>();
  async getItem(key: string): Promise<string | null> { return this.values.get(key) ?? null; }
  async setItem(key: string, value: string): Promise<void> { this.values.set(key, value); }
  async removeItem(key: string): Promise<void> { this.values.delete(key); }
}
export const MOBILE_AUTH_REALMS = Object.freeze({
  user: { issuer: "oq-user-auth", audience: "oq-user-apps", storageNamespace: "oq:user:" },
  owner: { issuer: "oq-owner-auth", audience: "oq-owner-apps", storageNamespace: "oq:owner:" },
  billingKillLock: true,
  paidFallbackAllowed: false
});
