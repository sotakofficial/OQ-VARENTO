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
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  headers: Readonly<Record<string, string>>;
  body?: string;
}
export interface MobileHttpResponse { status: number; body: unknown; }
export type MobileTransport = (request: MobileHttpRequest) => Promise<MobileHttpResponse>;
export interface MobileAuthOptions {
  role: MobileRole;
  storage: MobileKeyValueStore;
  transport?: MobileTransport;
  now?: () => number;
}
export class MobileAuthError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = "MobileAuthError"; }
}
const USER_SCOPE: UserScope = Object.freeze({ role: "user", issuer: "oq-user-auth", audience: "oq-user-apps", storageNamespace: "oq:user:" });
const OWNER_SCOPE: OwnerScope = Object.freeze({ role: "owner", issuer: "oq-owner-auth", audience: "oq-owner-apps", storageNamespace: "oq:owner:" });
const OWNER_PREFIX = "/api/v1/owner/";
const OWNER_STEP_UP_ACTIONS = new Set(["approval", "kill-switch", "policy"]);
const isOwnerPath = (path: string): boolean => path === "/api/v1/owner" || path.startsWith(OWNER_PREFIX);
const safePath = (path: string): boolean => path.startsWith("/api/v1/") && !path.includes("..") && !path.includes("\\") && !path.includes("?") && !path.includes("#");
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
    if (Date.parse(candidate.expiresAt) <= this.now()) {
      await this.clearSession();
      return null;
    }
    this.session = candidate;
    return candidate;
  }
  async establishSandboxSession(subject: string): Promise<MobileSession> {
    if (this.options.transport) throw new MobileAuthError("LIVE_AUTH_REQUIRED", "Sandbox sessions are available only when no backend transport is configured.");
    if (!subject.trim()) throw new MobileAuthError("SUBJECT_REQUIRED", "A non-empty subject is required.");
    const session: MobileSession = {
      accessToken: "sandbox." + this.scope.role + "." + subject.trim(),
      issuer: this.scope.issuer,
      audience: this.scope.audience,
      subject: subject.trim(),
      expiresAt: new Date(this.now() + 60 * 60 * 1000).toISOString(),
      mfaVerified: this.scope.role === "owner",
      ...(this.scope.role === "owner" ? { stepUpVerifiedUntil: new Date(this.now() + 5 * 60 * 1000).toISOString() } : {})
    };
    this.session = session;
    await this.options.storage.setItem(this.sessionKey, JSON.stringify(session));
    return session;
  }
  async acceptSession(session: MobileSession): Promise<void> {
    this.assertSessionScope(session);
    if (Date.parse(session.expiresAt) <= this.now()) throw new MobileAuthError("SESSION_EXPIRED", "The supplied session has expired.");
    this.session = session;
    await this.options.storage.setItem(this.sessionKey, JSON.stringify(session));
  }
  async clearSession(): Promise<void> {
    this.session = null;
    await this.options.storage.removeItem(this.sessionKey);
  }
  async request<T>(method: MobileHttpRequest["method"], path: string, body?: unknown): Promise<{ status: MobileFeatureStatus; data: T }> {
    this.assertRoute(path);
    if (!safePath(path)) throw new MobileAuthError("INVALID_API_PATH", "Only safe versioned API paths are accepted.");
    const session = await this.requireSession();
    if (this.scope.role === "owner" && this.requiresStepUp(path, method)) this.assertStepUp(session);
    if (!this.options.transport) {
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
  async verifyStepUp(twoFactorProof: string): Promise<void> {
    if (this.scope.role !== "owner") throw new MobileAuthError("OWNER_ONLY", "Step-up authentication is restricted to the owner application.");
    if (!twoFactorProof.trim()) throw new MobileAuthError("STEP_UP_REQUIRED", "A valid second-factor proof is required.");
    const session = await this.requireSession();
    if (!this.options.transport) {
      const updated: MobileSession = { ...session, mfaVerified: true, stepUpVerifiedUntil: new Date(this.now() + 5 * 60 * 1000).toISOString() };
      this.session = updated;
      await this.options.storage.setItem(this.sessionKey, JSON.stringify(updated));
      return;
    }
    const response = await this.options.transport({
      method: "POST", path: "/api/v1/owner/auth/step-up",
      headers: { Authorization: "Bearer " + session.accessToken, "X-Auth-Issuer": this.scope.issuer, "X-Auth-Audience": this.scope.audience, "X-Client-Role": "owner", "Content-Type": "application/json" },
      body: JSON.stringify({ proof: twoFactorProof })
    });
    if (response.status < 200 || response.status >= 300) throw new MobileAuthError("STEP_UP_REJECTED", "The server rejected the second-factor verification.");
    const result = response.body as { stepUpVerifiedUntil?: string };
    const updated: MobileSession = { ...session, mfaVerified: true, ...(result.stepUpVerifiedUntil ? { stepUpVerifiedUntil: result.stepUpVerifiedUntil } : { stepUpVerifiedUntil: new Date(this.now() + 5 * 60 * 1000).toISOString() }) };
    this.session = updated;
    await this.options.storage.setItem(this.sessionKey, JSON.stringify(updated));
  }
  private assertRoute(path: string): void {
    if (this.scope.role === "user" && isOwnerPath(path)) throw new MobileAuthError("USER_OWNER_ROUTE_FORBIDDEN", "The user application cannot call owner API routes.");
    if (this.scope.role === "owner" && path.startsWith("/api/v1/user/")) throw new MobileAuthError("OWNER_USER_ROUTE_FORBIDDEN", "The owner application cannot call user API routes.");
    if (this.scope.role === "owner" && !isOwnerPath(path)) throw new MobileAuthError("OWNER_ROUTE_REQUIRED", "The owner application is restricted to owner API routes.");
  }
  private requiresStepUp(path: string, method: MobileHttpRequest["method"]): boolean {
    if (method === "GET") return false;
    return /\/approvals?(\/|$)|\/kill-switch(\/|$)|\/polic(y|ies)(\/|$)/i.test(path);
  }
  private assertStepUp(session: MobileSession): void {
    if (!session.mfaVerified || !session.stepUpVerifiedUntil || Date.parse(session.stepUpVerifiedUntil) <= this.now()) {
      throw new MobileAuthError("STEP_UP_REQUIRED", "A fresh owner Step-up 2FA verification is required for this action.");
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
