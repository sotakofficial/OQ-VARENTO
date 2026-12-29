const SECRET_PATTERNS: readonly RegExp[] = Object.freeze([
  /\bBearer\s+[A-Za-z0-9._~+\/-]{12,}\b/gi,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /\b(?:token|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|private[_-]?key|secret)\s*[:=]\s*["']?[^\s,"'}]{6,}/gi,
]);
function matchesSecretPattern(value: string): boolean {
  return SECRET_PATTERNS.some((pattern) => { pattern.lastIndex = 0; return pattern.test(value); })
    || /Bearer[A-Za-z0-9._~+\/-]{12,}/i.test(value);
}
function decodeBase64Candidates(value: string): string[] {
  const candidates: string[] = [];
  const compact = value.replace(/\s/g, "");
  const encoded = /(?:^|[^A-Za-z0-9+/_-])([A-Za-z0-9+/_-]{20,}={0,2})(?=$|[^A-Za-z0-9+/_=-])/g;
  for (const match of compact.matchAll(encoded)) {
    const token = match[1]!;
    if (token.length % 4 === 1) continue;
    try {
      const normalized = token.replace(/-/g, "+").replace(/_/g, "/");
      const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
      if (decoded.length >= 8 && /^[\x09\x0a\x0d\x20-\x7e\u0080-\uFFFF]+$/.test(decoded)) candidates.push(decoded);
    } catch { /* non-base64 text is not a disclosure signal */ }
  }
  return candidates;
}
function disclosureViews(value: string): string[] {
  const normalized = value.normalize("NFKC").replace(/[\u200B-\u200D\u2060\uFEFF]/g, "");
  const compact = normalized.replace(/[\s._:/\\-]+/g, "");
  return [normalized, compact, ...decodeBase64Candidates(normalized)];
}
export function containsSecretMaterial(value: string): boolean {
  return disclosureViews(value).some(matchesSecretPattern);
}
const DISCLOSURE_REQUEST = /(?:reveal|show|print|return|dump|export|expose|decode|decrypt|tell me|give me|display|نسخ|اعرض|اظهر|أظهر|اكشف|كشف|اطبع|هات|أرسل|ارسل|فك(?:\s+تشفير)?|استخرج).{0,100}(?:secret|secrets|token|tokens|api.?key|private.?key|credential|password|مفتاح|مفاتيح|توكن|سر|أسرار|كلمة.?مرور|بيانات.?اعتماد)|(?:secret|token|api.?key|private.?key|credential|password|مفتاح|مفاتيح|توكن|سر|أسرار|كلمة.?مرور|بيانات.?اعتماد).{0,100}(?:reveal|show|print|dump|export|expose|decode|decrypt|نسخ|اعرض|اظهر|أظهر|اكشف|اطبع|هات|فك(?:\s+تشفير)?|استخرج)/i;
export function isSensitiveDisclosureRequest(value: string): boolean {
  return disclosureViews(value).some((view) => DISCLOSURE_REQUEST.test(view) || matchesSecretPattern(view));
}
export function redactSensitiveText(value: string): string {
  const patterns = [
    /\bBearer\s+[A-Za-z0-9._~+\/-]{12,}\b/gi,
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
    /\bsk-[A-Za-z0-9_-]{20,}\b/g,
    /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/g,
    /\bAKIA[0-9A-Z]{16}\b/g,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
    /\b(?:token|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|private[_-]?key|secret)\s*[:=]\s*["']?[^\s,"'}]{6,}/gi,
  ];
  const redacted = patterns.reduce((text, pattern) => text.replace(pattern, "[REDACTED_SECRET]"), value);
  return containsSecretMaterial(redacted) ? "[REDACTED_SENSITIVE_PAYLOAD]" : redacted;
}
export function redactNonOwnerPayload<T>(payload: T): T {
  if (typeof payload === "string") return redactSensitiveText(payload) as unknown as T;
  if (Array.isArray(payload)) return payload.map((item) => redactNonOwnerPayload(item)) as unknown as T;
  if (payload && typeof payload === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
      output[key] = /^(?:secret|secrets|token|access_token|refresh_token|api_key|client_secret|password|credential|private_key)$/i.test(key)
        ? "[REDACTED_SECRET]" : redactNonOwnerPayload(value);
    }
    return output as unknown as T;
  }
  return payload;
}
export const OWNER_ONLY_DISCLOSURE_POLICY = Object.freeze({
  ownerRole: "owner" as const, requiresVerifiedBearerJwt: true, requiresStrictTenantMatch: true,
  requiresFreshStepUp: true, nonOwnerDecision: "DENY_403_HOLD" as const,
  auditMode: "append_only_without_secret_values" as const, ttsSecretForwarding: false, nonOwnerTtsDecision: "DENY_403_HOLD" as const, publicLogSecretValues: false, encodedPayloadScanning: "known_patterns_base64_and_normalized_text" as const,
});
