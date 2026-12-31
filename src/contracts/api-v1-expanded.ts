export type DirectorKind = "personal" | "owner";
export type LocaleCode = "ar" | "ar-EG" | "en" | "en-US";
export type MemoryTier = "short_term" | "semantic" | "episodic";
export type EmployeeMemoryRequest = {
  tier: MemoryTier;
  namespace: string;
  content: string;
  consent: true;
  expiresAt?: string | null;
};
export type CreateEmployeeRequest = {
  name: string;
  roleKey: string;
  instructions: string;
  locale?: LocaleCode;
};
export type CreateVoiceSessionRequest = {
  directorKind: DirectorKind;
  language: "ar-EG" | "ar" | "en-US" | "en";
  conversationId?: string | null;
};
export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };
type RecordValue = Record<string, unknown>;

function record(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function tenantSafe(value: RecordValue): boolean {
  return !Object.prototype.hasOwnProperty.call(value, "tenantId") &&
    !Object.prototype.hasOwnProperty.call(value, "tenant_id");
}
function exactKeys(value: RecordValue, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}
function boundedString(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.length <= max;
}
function fail<T>(error: string): ParseResult<T> {
  return { ok: false, error };
}

export function parseCreateEmployeeRequest(input: unknown): ParseResult<CreateEmployeeRequest> {
  if (!record(input)) return fail("invalid_body");
  if (!tenantSafe(input)) return fail("tenant_scope_must_come_from_session");
  if (!exactKeys(input, ["name", "roleKey", "instructions", "locale"])) return fail("unexpected_field");
  if (!boundedString(input.name, 1, 100)) return fail("invalid_employee_name");
  if (!boundedString(input.roleKey, 1, 80) || !/^[a-z0-9][a-z0-9_.-]*$/i.test(input.roleKey)) return fail("invalid_role_key");
  if (!boundedString(input.instructions, 1, 12000)) return fail("invalid_employee_instructions");
  const locales = ["ar", "ar-EG", "en", "en-US"] as const;
  if (input.locale !== undefined && (typeof input.locale !== "string" || !locales.includes(input.locale as typeof locales[number]))) return fail("invalid_locale");
  return { ok: true, value: {
    name: input.name.trim(), roleKey: input.roleKey,
    instructions: input.instructions,
    ...(typeof input.locale === "string" ? { locale: input.locale as LocaleCode } : {}),
  }};
}

export function parseEmployeeMemoryRequest(input: unknown): ParseResult<EmployeeMemoryRequest> {
  if (!record(input)) return fail("invalid_body");
  if (!tenantSafe(input)) return fail("tenant_scope_must_come_from_session");
  if (!exactKeys(input, ["tier", "namespace", "content", "consent", "expiresAt"])) return fail("unexpected_field");
  if (!["short_term", "semantic", "episodic"].includes(String(input.tier))) return fail("invalid_memory_tier");
  if (!boundedString(input.namespace, 1, 160)) return fail("invalid_memory_namespace");
  if (!boundedString(input.content, 1, 12000)) return fail("invalid_memory_content");
  if (input.consent !== true) return fail("explicit_memory_consent_required");
  if (input.expiresAt !== undefined && input.expiresAt !== null &&
      (typeof input.expiresAt !== "string" || Number.isNaN(Date.parse(input.expiresAt)))) return fail("invalid_memory_expiry");
  return { ok: true, value: {
    tier: input.tier as MemoryTier,
    namespace: input.namespace,
    content: input.content,
    consent: true,
    ...(input.expiresAt === null || typeof input.expiresAt === "string" ? { expiresAt: input.expiresAt } : {}),
  }};
}

export function parseCreateVoiceSessionRequest(input: unknown): ParseResult<CreateVoiceSessionRequest> {
  if (!record(input)) return fail("invalid_body");
  if (!tenantSafe(input)) return fail("tenant_scope_must_come_from_session");
  if (!exactKeys(input, ["directorKind", "language", "conversationId"])) return fail("unexpected_field");
  if (input.directorKind !== "personal" && input.directorKind !== "owner") return fail("invalid_director_kind");
  if (!["ar-EG", "ar", "en-US", "en"].includes(String(input.language))) return fail("invalid_voice_language");
  if (input.conversationId !== undefined && input.conversationId !== null &&
      (typeof input.conversationId !== "string" || input.conversationId.length < 1 || input.conversationId.length > 128)) return fail("invalid_conversation_id");
  return { ok: true, value: {
    directorKind: input.directorKind,
    language: input.language as CreateVoiceSessionRequest["language"],
    ...(input.conversationId === null || typeof input.conversationId === "string" ? { conversationId: input.conversationId } : {}),
  }};
}
