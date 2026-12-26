export type DirectorKind = "personal" | "owner";
export type ConversationMode = "conversation" | "execute";
export type LocaleCode = "ar" | "ar-EG" | "en" | "en-US";

export interface CreateConversationRequest {
  directorKind: DirectorKind;
  title?: string;
  projectId?: string | null;
}

export interface CreateMessageRequest {
  content: string;
  mode: ConversationMode;
  locale?: LocaleCode;
  attachmentRefs?: string[];
}

export interface CreateVoiceSessionRequest {
  directorKind: DirectorKind;
  language: "ar-EG" | "ar" | "en-US" | "en";
  conversationId?: string | null;
}

export interface CreateToolConnectionRequest {
  providerKey: string;
  scope: "personal" | "tenant" | "owner_only";
  requestedScopes?: string[];
}

export interface ApiError {
  error: string;
  message: string;
  requestId: string;
  retryable: boolean;
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rejectTenantOverride(value: UnknownRecord): string | null {
  if (Object.prototype.hasOwnProperty.call(value, "tenantId") ||
      Object.prototype.hasOwnProperty.call(value, "tenant_id")) {
    return "tenant_scope_must_come_from_session";
  }
  return null;
}

function rejectUnexpectedKeys(value: UnknownRecord, allowed: readonly string[]): string | null {
  return Object.keys(value).some((key) => !allowed.includes(key)) ? "unexpected_field" : null;
}

export function parseCreateConversationRequest(input: unknown): ParseResult<CreateConversationRequest> {
  if (!isRecord(input)) return { ok: false, error: "invalid_body" };
  const scopeError = rejectTenantOverride(input) ?? rejectUnexpectedKeys(input, ["directorKind", "title", "projectId"]);
  if (scopeError) return { ok: false, error: scopeError };
  if (input.directorKind !== "personal" && input.directorKind !== "owner") {
    return { ok: false, error: "invalid_director_kind" };
  }
  if (input.title !== undefined &&
      (typeof input.title !== "string" || input.title.length > 160)) {
    return { ok: false, error: "invalid_title" };
  }
  if (input.projectId !== undefined &&
      input.projectId !== null &&
      (typeof input.projectId !== "string" || input.projectId.length > 128)) {
    return { ok: false, error: "invalid_project_id" };
  }
  return {
    ok: true,
    value: {
      directorKind: input.directorKind,
      ...(typeof input.title === "string" ? { title: input.title } : {}),
      ...(input.projectId === null || typeof input.projectId === "string"
        ? { projectId: input.projectId }
        : {}),
    },
  };
}

export function parseCreateMessageRequest(input: unknown): ParseResult<CreateMessageRequest> {
  if (!isRecord(input)) return { ok: false, error: "invalid_body" };
  const scopeError = rejectTenantOverride(input) ?? rejectUnexpectedKeys(input, ["content", "mode", "locale", "attachmentRefs"]);
  if (scopeError) return { ok: false, error: scopeError };
  if (typeof input.content !== "string" || input.content.trim().length === 0 ||
      input.content.length > 16_000) {
    return { ok: false, error: "invalid_content" };
  }
  if (input.mode !== "conversation" && input.mode !== "execute") {
    return { ok: false, error: "invalid_mode" };
  }
  const allowedLocales: LocaleCode[] = ["ar", "ar-EG", "en", "en-US"];
  if (input.locale !== undefined &&
      (typeof input.locale !== "string" || !allowedLocales.includes(input.locale as LocaleCode))) {
    return { ok: false, error: "invalid_locale" };
  }
  if (input.attachmentRefs !== undefined &&
      (!Array.isArray(input.attachmentRefs) || input.attachmentRefs.length > 10 ||
       !input.attachmentRefs.every((item) => typeof item === "string" && item.length > 0 && item.length <= 256))) {
    return { ok: false, error: "invalid_attachment_refs" };
  }
  return {
    ok: true,
    value: {
      content: input.content,
      mode: input.mode,
      ...(typeof input.locale === "string" ? { locale: input.locale as LocaleCode } : {}),
      ...(Array.isArray(input.attachmentRefs) ? { attachmentRefs: input.attachmentRefs as string[] } : {}),
    },
  };
}

export function parseCreateToolConnectionRequest(input: unknown): ParseResult<CreateToolConnectionRequest> {
  if (!isRecord(input)) return { ok: false, error: "invalid_body" };
  const scopeError = rejectTenantOverride(input) ?? rejectUnexpectedKeys(input, ["providerKey", "scope", "requestedScopes"]);
  if (scopeError) return { ok: false, error: scopeError };
  if (typeof input.providerKey !== "string" ||
      !/^[a-z0-9][a-z0-9_.-]{1,79}$/.test(input.providerKey)) {
    return { ok: false, error: "invalid_provider_key" };
  }
  if (input.scope !== "personal" && input.scope !== "tenant" && input.scope !== "owner_only") {
    return { ok: false, error: "invalid_connection_scope" };
  }
  if (input.requestedScopes !== undefined &&
      (!Array.isArray(input.requestedScopes) || input.requestedScopes.length > 30 ||
       !input.requestedScopes.every((item) => typeof item === "string" && item.length > 0 && item.length <= 160))) {
    return { ok: false, error: "invalid_requested_scopes" };
  }
  return {
    ok: true,
    value: {
      providerKey: input.providerKey,
      scope: input.scope,
      ...(Array.isArray(input.requestedScopes) ? { requestedScopes: input.requestedScopes as string[] } : {}),
    },
  };
}

export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && value.length >= 16 && value.length <= 128 &&
    /^[A-Za-z0-9._:-]+$/.test(value);
}
