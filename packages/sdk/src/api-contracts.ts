export type ApiMethod = "GET" | "POST" | "PATCH" | "DELETE";
export const API_V1 = Object.freeze({
  user: {
    conversations: "/api/v1/user/conversations",
    conversationMessages: (id: string) => `/api/v1/user/conversations/${encodeURIComponent(id)}/messages`,
    channelAudit: "/api/v1/user/channels/audit",
  },
  owner: {
    approvalDecision: "/api/v1/owner/approvals/decision",
    killSwitch: "/api/v1/owner/kill-switch",
    billingLock: "/api/v1/owner/policies/billing-lock",
    securityScan: "/api/v1/owner/security/scan",
    killSwitchReleaseRequest: "/api/v1/owner/kill-switch/release-request",
    stepUp: "/api/v1/owner/auth/step-up",
    webAuthnChallenge: "/api/v1/owner/auth/webauthn/challenge",
  },
} as const);
export type OwnerTwoFactorProof =
  | Readonly<{ kind: "totp"; code: string }>
  | Readonly<{ kind: "webauthn"; credentialId: string; authenticatorData: string; clientDataJSON: string; signature: string }>;
export const USER_API_PATHS = Object.freeze([
  API_V1.user.conversations, API_V1.user.conversationMessages(":id"), API_V1.user.channelAudit,
]);
export const OWNER_API_PATHS = Object.freeze([
  API_V1.owner.approvalDecision, API_V1.owner.killSwitch, API_V1.owner.billingLock, API_V1.owner.securityScan, API_V1.owner.stepUp, API_V1.owner.webAuthnChallenge, API_V1.owner.killSwitchReleaseRequest,
]);
export function isOwnerApiPath(path: string): boolean {
  const p = path.split("?")[0] ?? "";
  return p === "/api/v1/owner" || p.startsWith("/api/v1/owner/");
}
export function isUserApiPath(path: string): boolean {
  const p = path.split("?")[0] ?? "";
  return p === "/api/v1/user" || p.startsWith("/api/v1/user/");
}
export function assertApiPathForRole(role: "user" | "owner", path: string): void {
  let decodedPath:string;try{decodedPath=decodeURIComponent(path.split("?")[0]??"");}catch{throw new Error("INVALID_API_PATH");}
  if (!path.startsWith("/api/v1/") || decodedPath.split("/").includes("..") || decodedPath.includes(String.fromCharCode(92)) || decodedPath.includes("#") || /[\u0000-\u001f]/.test(decodedPath)) {
    throw new Error("INVALID_API_PATH");
  }
  if (role === "user" && isOwnerApiPath(path)) throw new Error("USER_OWNER_ROUTE_FORBIDDEN");
  if (role === "owner" && !isOwnerApiPath(path)) throw new Error("OWNER_ROUTE_REQUIRED");
}
