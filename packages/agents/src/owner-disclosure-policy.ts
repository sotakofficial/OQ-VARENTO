export function containsSecretMaterial(value: string): boolean {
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
  return patterns.some((pattern) => { pattern.lastIndex = 0; return pattern.test(value); });
}
const DISCLOSURE_REQUEST = /(?:reveal|show|print|return|dump|export|expose|decode|decrypt|tell me|give me|display|نسخ|اعرض|اظهر|أظهر|اكشف|كشف|اطبع|هات|أرسل|ارسل|فك(?:\s+تشفير)?|استخرج).{0,100}(?:secret|secrets|token|tokens|api.?key|private.?key|credential|password|مفتاح|مفاتيح|توكن|سر|أسرار|كلمة.?مرور|بيانات.?اعتماد)|(?:secret|token|api.?key|private.?key|credential|password|مفتاح|مفاتيح|توكن|سر|أسرار|كلمة.?مرور|بيانات.?اعتماد).{0,100}(?:reveal|show|print|dump|export|expose|decode|decrypt|نسخ|اعرض|اظهر|أظهر|اكشف|اطبع|هات|فك(?:\s+تشفير)?|استخرج)/i;
export function isSensitiveDisclosureRequest(value: string): boolean {
  return DISCLOSURE_REQUEST.test(value) || containsSecretMaterial(value);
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
  return patterns.reduce((text, pattern) => text.replace(pattern, "[REDACTED_SECRET]"), value);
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
  auditMode: "append_only_without_secret_values" as const, ttsSecretForwarding: false, publicLogSecretValues: false,
});
