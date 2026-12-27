export interface P0Env {
  DB: D1Database;
  GLOBAL_STATE?: KVNamespace;
  OWNER_JWT_PUBLIC_JWKS?: string;
  USER_JWT_PUBLIC_JWKS?: string;
  TOTP_ENCRYPTION_KEY?: string;
  BILLING_KILL_LOCK?: string;
  ALLOW_PAID_FALLBACK?: string;
  WEBAUTHN_RP_ID?: string;
  WEBAUTHN_ORIGIN?: string;
  APPROVAL_HMAC_SECRET?: string;
  APPROVAL_HMAC_KEY_VERSION?: string;
}
export interface AuthenticatedPrincipal {
  id: string;
  tenant_id: string;
  role: string;
  email: string;
  issuer: "oq-user-auth" | "oq-owner-auth";
  audience: "oq-user-apps" | "oq-owner-apps";
  auth_session_id: string;
  token_iat: number;
}
export class P0PolicyError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 403) { super(message); this.name = "P0PolicyError"; }
}
type JwtClaims = { iss?: string; aud?: string | string[]; sub?: string; tenant_id?: string; sid?: string; iat?: number; exp?: number; nbf?: unknown; jti?: string };
type JwtHeader = { alg?: string; typ?: string; kid?: string; crit?: unknown; jku?: unknown; x5u?: unknown; b64?: unknown };
type VerificationJwk = JsonWebKey & {
  kid?: string; alg?: string; use?: string; key_ops?: string[];
  d?: string; p?: string; q?: string; dp?: string; dq?: string; qi?: string; oth?: unknown; k?: string;
};
type VerificationJwks = { keys?: VerificationJwk[] };
const enc = new TextEncoder();
const SUPPORTED_JWT_ALGORITHMS = new Set(["EdDSA", "RS256", "ES256"]);
const decodeBase64Url = (value: string): Uint8Array => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};
const encodeBase64Url = (value: Uint8Array): string => {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
const sha256 = async (value: BufferSource): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", value));
const equalBytes = (a: Uint8Array, b: Uint8Array): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
};
const decodeJsonPart = <T>(part: string): T => JSON.parse(new TextDecoder().decode(decodeBase64Url(part))) as T;

async function verifyAsymmetricJwtSignature(
  algorithm: string,
  jwksText: string | undefined,
  kid: string,
  signed: Uint8Array,
  signature: Uint8Array,
): Promise<void> {
  if (!jwksText) throw new P0PolicyError("jwt_verifier_unconfigured", "The public JWT verification key set is not configured for this application surface.", 503);
  let jwks: VerificationJwks;
  try { jwks = JSON.parse(jwksText) as VerificationJwks; }
  catch { throw new P0PolicyError("jwt_verifier_configuration_invalid", "The public JWT verification key set is not valid JSON.", 503); }
  if (!jwks || typeof jwks !== "object" || Array.isArray(jwks) || !Array.isArray(jwks.keys) || jwks.keys.length < 1 || jwks.keys.length > 50) {
    throw new P0PolicyError("jwt_verifier_configuration_invalid", "The public JWT verification key set must contain between 1 and 50 keys.", 503);
  }
  const configuredKids = jwks.keys.map((candidate) => candidate?.kid).filter((value): value is string => typeof value === "string" && value.length > 0);
  if (new Set(configuredKids).size !== configuredKids.length) {
    throw new P0PolicyError("jwt_verifier_configuration_invalid", "The public JWT verification key set contains duplicate key identifiers.", 503);
  }
  const matches = jwks.keys.filter((candidate) => candidate && candidate.kid === kid);
  if (matches.length === 0) throw new P0PolicyError("jwt_verification_key_unknown", "JWT key identifier is not configured.", 401);
  if (matches.length !== 1) throw new P0PolicyError("jwt_verifier_configuration_invalid", "JWT key identifier is ambiguous.", 503);
  const jwk = matches[0]!;
  if ((jwk.alg && jwk.alg !== algorithm) || (jwk.use && jwk.use !== "sig") ||
      (Array.isArray(jwk.key_ops) && !jwk.key_ops.includes("verify")) ||
      jwk.d || jwk.p || jwk.q || jwk.dp || jwk.dq || jwk.qi || jwk.oth || jwk.k) {
    throw new P0PolicyError("jwt_verification_key_invalid", "JWT verification JWK must be a public signing key bound to the selected algorithm.", 503);
  }
  let importAlgorithm: any;
  let verifyAlgorithm: any;
  if (algorithm === "EdDSA" && jwk.kty === "OKP" && jwk.crv === "Ed25519") {
    importAlgorithm = { name: "Ed25519" };
    verifyAlgorithm = { name: "Ed25519" };
  } else if (algorithm === "RS256" && jwk.kty === "RSA") {
    importAlgorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    verifyAlgorithm = { name: "RSASSA-PKCS1-v1_5" };
  } else if (algorithm === "ES256" && jwk.kty === "EC" && jwk.crv === "P-256") {
    importAlgorithm = { name: "ECDSA", namedCurve: "P-256" };
    verifyAlgorithm = { name: "ECDSA", hash: "SHA-256" };
  } else {
    throw new P0PolicyError("jwt_verification_key_invalid", "JWT JWK type or curve does not match the selected algorithm.", 503);
  }
  let publicKey: CryptoKey;
  try { publicKey = await crypto.subtle.importKey("jwk", jwk, importAlgorithm, false, ["verify"]); }
  catch { throw new P0PolicyError("jwt_verification_key_invalid", "JWT public verification key could not be imported.", 503); }
  let valid = false;
  try { valid = await crypto.subtle.verify(verifyAlgorithm, publicKey, signature, signed); }
  catch { valid = false; }
  if (!valid) throw new P0PolicyError("jwt_signature_invalid", "JWT signature verification failed.", 401);
}

export async function verifyJwtSession(request: Request, env: P0Env, surface: "user" | "owner"): Promise<AuthenticatedPrincipal> {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9._-]+)$/);
  if (!match) throw new P0PolicyError("bearer_token_required", "A signed bearer JWT is required.", 401);
  const parts = match[1]!.split(".");
  if (parts.length !== 3) throw new P0PolicyError("jwt_malformed", "JWT structure is invalid.", 401);
  let header: JwtHeader;
  let claims: JwtClaims;
  try { header = decodeJsonPart(parts[0]!); claims = decodeJsonPart(parts[1]!); }
  catch { throw new P0PolicyError("jwt_malformed", "JWT encoding is invalid.", 401); }
  if (header.typ !== "JWT" || !header.alg || !SUPPORTED_JWT_ALGORITHMS.has(header.alg) ||
      !header.kid || !/^[A-Za-z0-9._-]{1,128}$/.test(header.kid) ||
      header.crit !== undefined || header.jku !== undefined || header.x5u !== undefined || header.b64 !== undefined) {
    throw new P0PolicyError("jwt_algorithm_rejected", "Only explicitly trusted EdDSA, RS256 or ES256 JWTs with a configured key identifier are accepted.", 401);
  }
  const issuer = surface === "owner" ? "oq-owner-auth" : "oq-user-auth";
  const audience = surface === "owner" ? "oq-owner-apps" : "oq-user-apps";
  if (claims.iss !== issuer || !(claims.aud === audience || (Array.isArray(claims.aud) && claims.aud.includes(audience)))) {
    throw new P0PolicyError("jwt_issuer_audience_rejected", "JWT issuer or audience does not match the requested application surface.", 401);
  }
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(claims.iat) || !Number.isInteger(claims.exp) || claims.iat! > now + 60 || claims.exp! <= now || claims.exp! - claims.iat! > 3600 ||
      (claims.nbf !== undefined && !Number.isInteger(claims.nbf))) {
    throw new P0PolicyError("jwt_time_invalid", "JWT is expired or outside the permitted token age.", 401);
  }
  if (claims.nbf !== undefined && (claims.nbf as number) > now) {
    throw new P0PolicyError("jwt_not_yet_valid", "JWT is not valid before its not-before (nbf) time.", 401);
  }
  if (!claims.sub || !claims.tenant_id || !claims.sid || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.sub) || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.tenant_id) || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.sid)) {
    throw new P0PolicyError("jwt_scope_missing", "JWT subject, tenant and session identifiers are required.", 401);
  }

  const trustSurface = surface === "owner" ? "owner" : "personal";
  const policy = await env.DB.prepare(
    "SELECT issuer,audience,allowed_algorithms_json,max_token_age_seconds,clock_skew_seconds,enabled FROM auth_trust_policies WHERE tenant_id=? AND session_surface=? LIMIT 1"
  ).bind(claims.tenant_id, trustSurface).first<{
    issuer: string; audience: string; allowed_algorithms_json: string;
    max_token_age_seconds: number; clock_skew_seconds: number; enabled: number;
  }>();
  let algorithms: string[] = [];
  try {
    const parsed = JSON.parse(policy?.allowed_algorithms_json || "[]") as unknown;
    if (Array.isArray(parsed) && parsed.every((value) => typeof value === "string")) algorithms = parsed;
  } catch { algorithms = []; }
  if (!policy || Number(policy.enabled) !== 1 || policy.issuer !== issuer || policy.audience !== audience ||
      !algorithms.includes(header.alg) || algorithms.includes("HS256")) {
    throw new P0PolicyError(surface === "owner" ? "owner_auth_trust_policy_disabled" : "user_auth_trust_policy_disabled", "Authentication is blocked until an enabled D1 trust policy explicitly trusts this issuer, audience and asymmetric algorithm.", 401);
  }
  if (now - claims.iat! > Number(policy.max_token_age_seconds) + Number(policy.clock_skew_seconds)) {
    throw new P0PolicyError("jwt_too_old_for_trust_policy", "JWT exceeds the D1 trust-policy token age.", 401);
  }
  const jwksText = surface === "owner" ? env.OWNER_JWT_PUBLIC_JWKS : env.USER_JWT_PUBLIC_JWKS;
  await verifyAsymmetricJwtSignature(header.alg, jwksText, header.kid, enc.encode(parts[0] + "." + parts[1]), decodeBase64Url(parts[2]!));

  const session = await env.DB.prepare(
    "SELECT u.id,u.email,m.role,m.tenant_id,s.id AS auth_session_id,s.expires_at,s.issuer,s.audience FROM auth_sessions s JOIN users u ON u.id=s.user_id JOIN tenant_memberships m ON m.user_id=u.id AND m.tenant_id=s.tenant_id WHERE s.id=? AND s.user_id=? AND s.tenant_id=? AND s.issuer=? AND s.audience=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active'"
  ).bind(claims.sid, claims.sub, claims.tenant_id, issuer, audience, new Date().toISOString()).first<{
    id: string; email: string; role: string; tenant_id: string; auth_session_id: string; expires_at: string; issuer: string; audience: string;
  }>();
  if (!session) throw new P0PolicyError("session_not_active", "The backing D1 session is missing, expired, revoked or outside this tenant.", 401);
  if (surface === "owner" && session.role !== "owner") throw new P0PolicyError("owner_role_required", "An owner membership is required.", 403);
  if (surface === "user" && !["owner", "admin", "member", "viewer"].includes(session.role)) throw new P0PolicyError("user_role_required", "A valid user membership is required.", 403);
  return { id: session.id, tenant_id: session.tenant_id, role: session.role, email: session.email, issuer, audience, auth_session_id: session.auth_session_id, token_iat: claims.iat! };
}
export async function enforceCentralPolicy(env: P0Env, pathname: string): Promise<void> {
  const lockOverride = env.BILLING_KILL_LOCK === "false";
  const fallbackOverride = env.ALLOW_PAID_FALLBACK === "true";
  const row = await env.DB.prepare("SELECT value_json FROM system_settings WHERE key='billing_policy'").first<{ value_json: string }>();
  if (!row?.value_json) throw new P0PolicyError("billing_policy_missing", "The durable D1 free-only billing policy is missing; API operations fail closed.", 503);
  let stored: { mode?: string; paid_services_allowed?: boolean; automatic_upgrades_allowed?: boolean };
  try { stored = JSON.parse(row.value_json) as typeof stored; }
  catch { throw new P0PolicyError("billing_policy_corrupt", "Billing policy is corrupt; paid operations are denied.", 503); }
  if (stored.mode !== "free-only" || stored.paid_services_allowed !== false || stored.automatic_upgrades_allowed !== false) {
    throw new P0PolicyError("billing_policy_not_locked", "D1 must explicitly retain free-only mode with paid services and automatic upgrades disabled.", 503);
  }
  if (lockOverride || fallbackOverride) {
    throw new P0PolicyError("billing_policy_override_forbidden", "P0 requires BILLING_KILL_LOCK=true and ALLOW_PAID_FALLBACK=false; runtime overrides are rejected.", 423);
  }
  const paidOperation = /checkout|payment|subscribe|subscription|provider|fallback|billing\/upgrade|paid|purchase/i.test(pathname);
  if (paidOperation) {
    throw new P0PolicyError("billing_kill_lock_active", "Checkout, paid-provider activation and paid fallback are disabled throughout P0.", 423);
  }
  if (await isGlobalKillSwitchActive(env) && /tool|router|dispatch|execute|agents?\/(?:run|dispatch)|tasks?\/(?:run|dispatch)/i.test(pathname)) {
    throw new P0PolicyError("global_kill_switch_active", "Tool calls and router dispatch are stopped by the global kill switch.", 423);
  }
}

export async function isGlobalKillSwitchActive(env: P0Env): Promise<boolean> {
  try {
    if (!env.GLOBAL_STATE) return true;
    const row = await env.DB.prepare("SELECT active FROM global_kill_state WHERE id=1").first<{ active: number }>();
    if (Number(row?.active) === 1) return true;
    const kv = await env.GLOBAL_STATE.get("global_kill_switch");
    return kv === "1";
  } catch { return true; }
}

export async function assertFreshOwnerStepUp(env: P0Env, principal: AuthenticatedPrincipal): Promise<void> {
  const tokenHash = Array.from(await sha256(enc.encode(principal.auth_session_id))).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare(
    "SELECT expires_at FROM owner_step_up_sessions WHERE tenant_id=? AND user_id=? AND token_hash=? AND revoked_at IS NULL AND expires_at>?"
  ).bind(principal.tenant_id, principal.id, tokenHash, new Date().toISOString()).first<{ expires_at: string }>();
  if (!row) throw new P0PolicyError("step_up_required", "A fresh server-verified owner TOTP or WebAuthn assertion is required.", 403);
}

async function decryptTotpSecret(ciphertext: string, env: P0Env): Promise<Uint8Array> {
  if (!env.TOTP_ENCRYPTION_KEY) throw new P0PolicyError("totp_decryption_unconfigured", "TOTP encryption key is not configured.", 503);
  const keyBytes = decodeBase64Url(env.TOTP_ENCRYPTION_KEY);
  if (keyBytes.length !== 32) throw new P0PolicyError("totp_decryption_key_invalid", "TOTP encryption key must decode to 32 bytes.", 503);
  const [ivText, dataText] = ciphertext.split(".");
  if (!ivText || !dataText) throw new P0PolicyError("totp_ciphertext_invalid", "Stored TOTP credential is malformed.", 503);
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: decodeBase64Url(ivText) }, key, decodeBase64Url(dataText))); }
  catch { throw new P0PolicyError("totp_decryption_failed", "Stored TOTP credential could not be decrypted.", 503); }
}
export async function verifyTotp(secret: Uint8Array, supplied: string, now = Date.now()): Promise<number | null> {
  if (!/^\d{6,8}$/.test(supplied)) return null;
  const step = Math.floor(now / 30000);
  for (let offset = -1; offset <= 1; offset++) {
    const counter = step + offset;
    const buffer = new ArrayBuffer(8);
    new DataView(buffer).setBigUint64(0, BigInt(counter), false);
    const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, buffer));
    const index = digest[digest.length - 1]! & 0x0f;
    const binary = ((digest[index]! & 0x7f) << 24) | (digest[index + 1]! << 16) | (digest[index + 2]! << 8) | digest[index + 3]!;
    const code = String(binary % (10 ** supplied.length)).padStart(supplied.length, "0");
    if (code === supplied) return counter;
  }
  return null;
}
function derEcdsaToRaw(signature: Uint8Array): Uint8Array {
  if (signature.length === 64) return signature;
  if (signature[0] !== 0x30) throw new P0PolicyError("webauthn_signature_invalid", "ECDSA signature is not valid DER.", 401);
  let offset = 2;
  if (signature[offset++] !== 0x02) throw new P0PolicyError("webauthn_signature_invalid", "ECDSA signature R component is missing.", 401);
  const rLength = signature[offset++]!;
  const r = signature.slice(offset, offset + rLength); offset += rLength;
  if (signature[offset++] !== 0x02) throw new P0PolicyError("webauthn_signature_invalid", "ECDSA signature S component is missing.", 401);
  const sLength = signature[offset++]!;
  const s = signature.slice(offset, offset + sLength);
  const trim = (part: Uint8Array) => part.length > 32 ? part.slice(part.length - 32) : part;
  const rr = trim(r), ss = trim(s), raw = new Uint8Array(64);
  raw.set(rr, 32 - rr.length); raw.set(ss, 64 - ss.length);
  return raw;
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Encode(bytes: Uint8Array): string {
  let bits = 0, value = 0, output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { output += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}
async function encryptTotpSecret(secret: Uint8Array, env: P0Env): Promise<string> {
  if (!env.TOTP_ENCRYPTION_KEY) throw new P0PolicyError("totp_encryption_unconfigured", "TOTP encryption key is not configured.", 503);
  const keyBytes = decodeBase64Url(env.TOTP_ENCRYPTION_KEY);
  if (keyBytes.length !== 32) throw new P0PolicyError("totp_encryption_key_invalid", "TOTP encryption key must decode to 32 bytes.", 503);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, secret));
  return encodeBase64Url(iv) + "." + encodeBase64Url(encrypted);
}
export async function beginTotpEnrollment(env: P0Env, principal: AuthenticatedPrincipal): Promise<{ secret: string; otpauthUrl: string }> {
  if (Math.floor(Date.now() / 1000) - principal.token_iat > 300) throw new P0PolicyError("owner_reauthentication_required", "Owner reauthentication within five minutes is required to enroll TOTP.", 401);
  const secretBytes = crypto.getRandomValues(new Uint8Array(20));
  const secret = base32Encode(secretBytes);
  const ciphertext = await encryptTotpSecret(secretBytes, env);
  await env.DB.prepare("INSERT INTO owner_mfa_credentials(id,tenant_id,user_id,credential_type,credential_id,totp_secret_ciphertext,enabled) VALUES(?,?,?,'totp','totp-primary',?,0) ON CONFLICT(tenant_id,user_id,credential_type,credential_id) DO UPDATE SET totp_secret_ciphertext=excluded.totp_secret_ciphertext,enabled=0,last_used_counter=NULL")
    .bind(crypto.randomUUID(), principal.tenant_id, principal.id, ciphertext).run();
  const label = encodeURIComponent("OQ VARENTO:" + principal.email);
  const issuer = encodeURIComponent("OQ VARENTO");
  return { secret, otpauthUrl: "otpauth://totp/" + label + "?secret=" + secret + "&issuer=" + issuer + "&algorithm=SHA1&digits=6&period=30" };
}
export async function confirmTotpEnrollment(env: P0Env, principal: AuthenticatedPrincipal, code: string): Promise<string> {
  const credential = await env.DB.prepare("SELECT id,totp_secret_ciphertext FROM owner_mfa_credentials WHERE tenant_id=? AND user_id=? AND credential_type='totp' AND credential_id='totp-primary' AND enabled=0 LIMIT 1")
    .bind(principal.tenant_id, principal.id).first<{ id: string; totp_secret_ciphertext: string }>();
  if (!credential) throw new P0PolicyError("totp_enrollment_not_pending", "There is no pending TOTP enrollment for this owner.", 409);
  const secret = await decryptTotpSecret(credential.totp_secret_ciphertext, env);
  const acceptedStep = await verifyTotp(secret, code);
  if (acceptedStep === null) throw new P0PolicyError("totp_enrollment_code_invalid", "The supplied TOTP code is invalid.", 401);
  const result = await env.DB.prepare("UPDATE owner_mfa_credentials SET enabled=1,last_used_counter=? WHERE id=? AND tenant_id=? AND user_id=? AND enabled=0")
    .bind(acceptedStep, credential.id, principal.tenant_id, principal.id).run();
  if (result.meta?.changes !== 1) throw new P0PolicyError("totp_enrollment_race", "TOTP enrollment changed concurrently; restart enrollment.", 409);
  return persistStepUp(env, principal, "totp");
}

export async function createWebAuthnChallenge(env: P0Env, principal: AuthenticatedPrincipal): Promise<{ challengeId: string; challenge: string; expiresAt: string; rpId: string }> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const challenge = encodeBase64Url(raw);
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 120000).toISOString();
  const hash = Array.from(await sha256(raw)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare("INSERT INTO owner_step_up_challenges(id,tenant_id,user_id,challenge_hash,expires_at) VALUES(?,?,?,?,?)")
    .bind(id, principal.tenant_id, principal.id, hash, expiresAt).run();
  const rpId = env.WEBAUTHN_RP_ID;
  if (!rpId) throw new P0PolicyError("webauthn_rp_id_unconfigured", "WebAuthn RP ID is not configured.", 503);
  return { challengeId: id, challenge, expiresAt, rpId };
}

export async function verifyOwnerStepUp(env: P0Env, principal: AuthenticatedPrincipal, proof: Record<string, unknown>): Promise<string> {
  const method = proof.type;
  if (method === "totp") {
    const code = String(proof.code || "");
    if (!/^\d{6,8}$/.test(code)) throw new P0PolicyError("totp_proof_invalid", "A numeric RFC 6238 TOTP code is required.", 401);
    const credential = await env.DB.prepare("SELECT id,totp_secret_ciphertext,last_used_counter FROM owner_mfa_credentials WHERE tenant_id=? AND user_id=? AND credential_type='totp' AND enabled=1 LIMIT 1")
      .bind(principal.tenant_id, principal.id).first<{ id: string; totp_secret_ciphertext: string; last_used_counter: number | null }>();
    if (!credential) throw new P0PolicyError("totp_not_enrolled", "No active owner TOTP credential is enrolled.", 403);
    const secret = await decryptTotpSecret(credential.totp_secret_ciphertext, env);
    const acceptedStep = await verifyTotp(secret, code);
    if (acceptedStep === null || (credential.last_used_counter !== null && acceptedStep <= Number(credential.last_used_counter))) {
      throw new P0PolicyError("totp_invalid_or_replayed", "TOTP is invalid, expired or has already been used.", 401);
    }
    const now = new Date().toISOString();
    const update = await env.DB.prepare("UPDATE owner_mfa_credentials SET last_used_counter=? WHERE id=? AND tenant_id=? AND user_id=? AND enabled=1 AND (last_used_counter IS NULL OR last_used_counter<?)")
      .bind(acceptedStep, credential.id, principal.tenant_id, principal.id, acceptedStep).run();
    if (update.meta?.changes !== 1) throw new P0PolicyError("totp_replay_rejected", "TOTP was concurrently used or replayed.", 409);
    return persistStepUp(env, principal, "totp");
  }
  if (method !== "webauthn") throw new P0PolicyError("step_up_method_rejected", "Only enrolled TOTP or WebAuthn assertions are accepted.", 401);
  const challengeId = String(proof.challengeId || "");
  const credentialId = String(proof.credentialId || "");
  const clientDataText = String(proof.clientDataJSON || "");
  const authDataText = String(proof.authenticatorData || "");
  const signatureText = String(proof.signature || "");
  if (!challengeId || !credentialId || !clientDataText || !authDataText || !signatureText) throw new P0PolicyError("webauthn_assertion_incomplete", "A complete WebAuthn challenge-response assertion is required.", 401);
  const challengeRow = await env.DB.prepare("SELECT id,challenge_hash,expires_at FROM owner_step_up_challenges WHERE id=? AND tenant_id=? AND user_id=? AND consumed_at IS NULL AND expires_at>?")
    .bind(challengeId, principal.tenant_id, principal.id, new Date().toISOString()).first<{ id: string; challenge_hash: string; expires_at: string }>();
  if (!challengeRow) throw new P0PolicyError("webauthn_challenge_expired_or_used", "WebAuthn challenge is missing, expired or already consumed.", 401);
  let clientData: { type?: string; challenge?: string; origin?: string; crossOrigin?: boolean };
  const clientDataBytes = decodeBase64Url(clientDataText);
  try { clientData = JSON.parse(new TextDecoder().decode(clientDataBytes)) as typeof clientData; }
  catch { throw new P0PolicyError("webauthn_client_data_invalid", "WebAuthn clientDataJSON is invalid.", 401); }
  if (clientData.type !== "webauthn.get" || clientData.origin !== env.WEBAUTHN_ORIGIN || clientData.crossOrigin === true || !clientData.challenge) {
    throw new P0PolicyError("webauthn_origin_or_type_rejected", "WebAuthn origin, challenge type or cross-origin state is invalid.", 401);
  }
  const rawChallenge = decodeBase64Url(clientData.challenge);
  const challengeHash = Array.from(await sha256(rawChallenge)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  if (challengeHash !== challengeRow.challenge_hash) throw new P0PolicyError("webauthn_challenge_mismatch", "WebAuthn challenge does not match the issued server challenge.", 401);
  const credential = await env.DB.prepare("SELECT id,public_key_jwk,credential_id FROM owner_mfa_credentials WHERE tenant_id=? AND user_id=? AND credential_type='webauthn' AND credential_id=? AND enabled=1 LIMIT 1")
    .bind(principal.tenant_id, principal.id, credentialId).first<{ id: string; public_key_jwk: string; credential_id: string }>();
  if (!credential) throw new P0PolicyError("webauthn_credential_unknown", "WebAuthn credential is not enrolled for this owner.", 401);
  const authenticatorData = decodeBase64Url(authDataText);
  if (authenticatorData.length < 37) throw new P0PolicyError("webauthn_authenticator_data_invalid", "WebAuthn authenticator data is too short.", 401);
  const rpId = env.WEBAUTHN_RP_ID;
  if (!rpId || !equalBytes(authenticatorData.slice(0, 32), await sha256(enc.encode(rpId)))) throw new P0PolicyError("webauthn_rp_id_mismatch", "WebAuthn RP ID hash does not match.", 401);
  const flags = authenticatorData[32]!;
  if ((flags & 0x01) === 0 || (flags & 0x04) === 0) throw new P0PolicyError("webauthn_user_presence_or_verification_required", "WebAuthn requires both user presence and user verification.", 401);
  const signCount = new DataView(authenticatorData.buffer, authenticatorData.byteOffset, authenticatorData.byteLength).getUint32(33, false);
  const storedCredential = await env.DB.prepare("SELECT last_used_counter FROM owner_mfa_credentials WHERE id=? AND tenant_id=? AND user_id=?").bind(credential.id, principal.tenant_id, principal.id).first<{ last_used_counter: number | null }>();
  if (Number(storedCredential?.last_used_counter || 0) > 0 && signCount <= Number(storedCredential?.last_used_counter || 0)) throw new P0PolicyError("webauthn_counter_replay", "WebAuthn authenticator counter did not advance.", 401);
  const clientHash = await sha256(clientDataBytes);
  const signedData = new Uint8Array(authenticatorData.length + clientHash.length);
  signedData.set(authenticatorData); signedData.set(clientHash, authenticatorData.length);
  let jwk: JsonWebKey;
  try { jwk = JSON.parse(credential.public_key_jwk) as JsonWebKey; } catch { throw new P0PolicyError("webauthn_public_key_invalid", "Stored WebAuthn public key is not valid JWK.", 503); }
  const algorithm = jwk.kty === "RSA" ? "RS256" : "ES256";
  const publicKey = await crypto.subtle.importKey("jwk", jwk, algorithm === "ES256" ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signature = decodeBase64Url(signatureText);
  const valid = algorithm === "ES256"
    ? await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, derEcdsaToRaw(signature), signedData)
    : await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signedData);
  if (!valid) throw new P0PolicyError("webauthn_signature_invalid", "WebAuthn assertion signature verification failed.", 401);
  const now = new Date().toISOString();
  const consumed = await env.DB.prepare("UPDATE owner_step_up_challenges SET consumed_at=? WHERE id=? AND tenant_id=? AND user_id=? AND consumed_at IS NULL AND expires_at>?")
    .bind(now, challengeId, principal.tenant_id, principal.id, now).run();
  if (consumed.meta?.changes !== 1) throw new P0PolicyError("webauthn_challenge_replayed", "WebAuthn challenge was already consumed.", 409);
  if (signCount > 0) {
    const counterUpdate = await env.DB.prepare("UPDATE owner_mfa_credentials SET last_used_counter=? WHERE id=? AND tenant_id=? AND user_id=? AND (last_used_counter IS NULL OR last_used_counter<?)")
      .bind(signCount, credential.id, principal.tenant_id, principal.id, signCount).run();
    if (counterUpdate.meta?.changes !== 1) throw new P0PolicyError("webauthn_counter_replay", "WebAuthn authenticator counter was concurrently consumed.", 409);
  }
  return persistStepUp(env, principal, "webauthn");
}

async function persistStepUp(env: P0Env, principal: AuthenticatedPrincipal, method: "totp" | "webauthn"): Promise<string> {
  const verifiedUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const tokenHash = Array.from(await sha256(enc.encode(principal.auth_session_id))).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare(
    "INSERT INTO owner_step_up_sessions(id,tenant_id,user_id,token_hash,expires_at,revoked_at,created_at) VALUES(?,?,?,?,?,NULL,?) ON CONFLICT(tenant_id,user_id,token_hash) DO UPDATE SET expires_at=excluded.expires_at,revoked_at=NULL,created_at=excluded.created_at"
  ).bind(crypto.randomUUID(), principal.tenant_id, principal.id, tokenHash, verifiedUntil, new Date().toISOString()).run();
  return verifiedUntil;
}
