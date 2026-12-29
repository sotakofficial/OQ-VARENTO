export type ApiMethod = "GET" | "POST" | "PATCH" | "DELETE";
export type AssistantMessageRating = "like" | "dislike";
export type MessageFeedbackEvent = Readonly<{ messageId: string; rating: AssistantMessageRating | null; role: "assistant" }>;
export type MessageFeedbackAdapter = (event: MessageFeedbackEvent) => Promise<void> | void;
export type OqVarentoVoiceProvider = Readonly<{
  speak?: (text: string, options: { language: "ar-EG"; style: "young-egyptian-professional" }) => Promise<void> | void;
  stopSpeaking?: () => Promise<void> | void;
  startLive?: (options: { language: "ar-EG"; style: "young-egyptian-professional"; onTranscript: (text: string) => void; onState: (state: "connecting" | "listening" | "speaking" | "closed" | "error") => void }) => Promise<{ stop: () => Promise<void> | void }> | { stop: () => Promise<void> | void };
}>;

export const USER_API = Object.freeze({
  conversations: "/api/v1/user/conversations",
  personalAssistantChat: "/api/user/chat",
  conversationMessages: (id: string) => "/api/v1/user/conversations/" + encodeURIComponent(assertPathId(id)) + "/messages",
  channelAudit: "/api/v1/user/channels/audit",
} as const);

export const OWNER_API = Object.freeze({
  approvals: "/api/v1/owner/approvals",
  approvalDecision: "/api/v1/owner/approvals/decision",
  killSwitch: "/api/v1/owner/kill-switch",
  billingLock: "/api/v1/owner/policies/billing-lock",
  securityScan: "/api/v1/owner/security/scan",
  stepUp: "/api/v1/owner/auth/step-up",
  logout: "/api/v1/owner/auth/logout",
  ceoChat: "/api/v1/owner/ceo-chat",
  p0Gates: "/api/v1/owner/p0-gates",
  auditLogs: "/api/v1/owner/audit-logs",
  stepUpChallenge: "/api/v1/owner/auth/step-up/challenge",
  totpEnroll: "/api/v1/owner/auth/mfa/totp/enroll",
  totpConfirm: "/api/v1/owner/auth/mfa/totp/confirm",
  rollbackCeo: "/api/v1/owner/rollback/ceo",
  rollbackPlatform: "/api/v1/owner/rollback/platform",
  agentScope: (agentId: string) => "/api/v1/owner/agents/" + encodeURIComponent(assertPathId(agentId)) + "/scope",
  safetyCheckpoint: "/api/v1/owner/safety-checkpoint",
  projectMap: "/api/v1/owner/project-map",
} as const);

export type UserApiPath =
  | typeof USER_API.conversations
  | typeof USER_API.personalAssistantChat
  | ReturnType<typeof USER_API.conversationMessages>
  | typeof USER_API.channelAudit;

export type OwnerApiPath =
  | typeof OWNER_API.approvals
  | typeof OWNER_API.approvalDecision
  | typeof OWNER_API.killSwitch
  | typeof OWNER_API.billingLock
  | typeof OWNER_API.securityScan
  | typeof OWNER_API.stepUp
  | typeof OWNER_API.logout
  | typeof OWNER_API.ceoChat
  | typeof OWNER_API.p0Gates
  | typeof OWNER_API.auditLogs
  | typeof OWNER_API.stepUpChallenge
  | typeof OWNER_API.totpEnroll
  | typeof OWNER_API.totpConfirm
  | typeof OWNER_API.rollbackCeo
  | typeof OWNER_API.rollbackPlatform
  | ReturnType<typeof OWNER_API.agentScope>
  | typeof OWNER_API.safetyCheckpoint
  | typeof OWNER_API.projectMap;

export type MobileApiPath = UserApiPath | OwnerApiPath;

export type ConversationRecord = Readonly<{
  id: string;
  title: string;
  status: "active" | "archived";
  created_at: string;
  updated_at?: string;
}>;
export type ConversationMessage = Readonly<{
  id: string;
  role: "user" | "assistant" | "system";
  content_text: string;
  modality: string;
  created_at: string;
}>;
export type ConversationListResponse = Readonly<{ conversations: ConversationRecord[] }>;
export type ConversationCreateResponse = ConversationRecord;
export type ConversationMessagesResponse = Readonly<{ conversationId: string; messages: ConversationMessage[] }>;
export type UserAssistantChatResponse = Readonly<{ ok: true; mode: "conversation"; conversation_id: string; conversation_title: string; user_message_id: string; assistant_message_id: string; reply: string; model: string }>;
export type ConversationSendResponse = Readonly<{
  accepted: true;
  conversationId: string;
  message: ConversationMessage;
  assistantMessage?: ConversationMessage;
}>;

export type TotpStepUpProof = Readonly<{ type: "totp"; code: string }>;
export type WebAuthnStepUpProof = Readonly<{
  type: "webauthn";
  challengeId: string;
  credentialId: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  userHandle?: string;
}>;
export type StepUpProof = TotpStepUpProof | WebAuthnStepUpProof;

const OWNER_PREFIX = "/api/v1/owner/";
const USER_PREFIX = "/api/v1/user/";

function assertPathId(value: string): string {
  const id = String(value || "").trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new TypeError("Invalid API resource identifier.");
  return id;
}

export function isOwnerApiPath(path: string): boolean {
  return path === "/api/v1/owner" || path.startsWith(OWNER_PREFIX);
}

export function isUserApiPath(path: string): boolean {
  return path === USER_API.personalAssistantChat || path.startsWith(USER_PREFIX);
}

export function assertApiPathForRole(role: "user" | "owner", path: string): void {
  const legacyUserChat = path === USER_API.personalAssistantChat;
  if ((!path.startsWith("/api/v1/") && !legacyUserChat) || path.includes("..") || path.includes("\\") || path.includes("?") || path.includes("#")) {
    throw new TypeError("Only safe versioned API paths are accepted.");
  }
  if (role === "user") {
    if (isOwnerApiPath(path)) throw new TypeError("User applications cannot call owner API routes.");
    const knownUserPath = path === USER_API.conversations
      || path === USER_API.channelAudit
      || path === USER_API.personalAssistantChat
      || /^\/api\/v1\/user\/conversations\/[A-Za-z0-9_-]{1,128}\/messages$/.test(path);
    if (!knownUserPath) throw new TypeError("User applications may call only the declared user API contract.");
    return;
  }
  const knownOwnerPath = Object.values(OWNER_API).some((value) => typeof value === "string" && value === path)
    || /^\/api\/v1\/owner\/agents\/[A-Za-z0-9_-]{1,128}\/scope$/.test(path);
  if (!knownOwnerPath) throw new TypeError("Owner applications may call only the declared owner API contract.");
}

export function isStepUpProtectedOwnerRoute(method: ApiMethod, path: string): boolean {
  if (method === "GET") return path === OWNER_API.safetyCheckpoint || path === OWNER_API.projectMap;
  return path === OWNER_API.approvalDecision
    || path === OWNER_API.rollbackCeo || path === OWNER_API.rollbackPlatform
    || path === OWNER_API.safetyCheckpoint || path === OWNER_API.projectMap
    || /^\/api\/v1\/owner\/agents\/[A-Za-z0-9_-]{1,128}\/scope$/.test(path)
    || path === OWNER_API.killSwitch
    || path === OWNER_API.billingLock
    || path === OWNER_API.securityScan;
}

export const API_AUTH_REALMS = Object.freeze({
  user: Object.freeze({ issuer: "oq-user-auth", audience: "oq-user-apps" }),
  owner: Object.freeze({ issuer: "oq-owner-auth", audience: "oq-owner-apps" }),
  billingKillLockDefault: true,
  allowPaidFallbackDefault: false,
});

export type OwnerCeoChatResponse = Readonly<{
  accepted: true;
  messageId: string;
  createdAt: string;
  auditId: string;
  assistantReply: string;
}>;

export type OwnerP0GateStatus = Readonly<{ gates_status: "PASS" | "HOLD"; gates: readonly { gate: 1 | 2 | 3 | 4 | 5; name: string; decision: "PASS" | "HOLD"; reason: string }[]; audit_log: null }>;

export type OwnerAuditLog = Readonly<{ id: string; event_type: string; resource_type: string; resource_id: string | null; details_json: string; created_at: string }>;
