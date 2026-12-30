/**
 * Mandatory output-boundary redaction for reports, logs, errors and HOLD_EXPORT.
 * This is defense in depth; secret-bearing sources must still be excluded upstream.
 */
const SECRET_FIELD = /(?:secret|token|password|passwd|credential|authorization|api[_-]?key|private[_-]?key|client[_-]?secret)/i;
const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+\/-]{12,}={0,2}/gi,
  /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{12,}\b/g,
  /\b(?:api[_-]?key|token|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|secret|authorization)\s*[:=]\s*["']?[^\s"',;}]+/gi,
  /\b[A-Za-z0-9_-]{32,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g,
  /\b[A-Za-z0-9_-]{48,}\b/g,
];
const INTERNAL_PATHS: readonly RegExp[] = [
  /(?:file:\/\/)?\/mnt\/data(?:\/[\w./-]*)?/gi,
  /(?:file:\/\/)?\/home\/runner\/work(?:\/[\w./-]*)?/gi,
  /(?:file:\/\/)?\/workspace(?:\/[\w./-]*)?/gi,
  /(?:file:\/\/)?\/root(?:\/[\w./-]*)?/gi,
  /(?:file:\/\/)?\/etc\/(?:secrets|ssl\/private)(?:\/[\w./-]*)?/gi,
];
const REDACTED = "[REDACTED]";
const UNSAFE = "[OUTPUT_REDACTED:UNSAFE_VALUE]";

export function redactText(value: string): string {
  let result = value;
  for (const pattern of SECRET_PATTERNS) result = result.replace(pattern, REDACTED);
  for (const pattern of INTERNAL_PATHS) result = result.replace(pattern, "[INTERNAL_PATH_REDACTED]");
  return result;
}

export function redactForOutput<T>(value: T): T {
  try {
    const seen = new WeakSet<object>();
    const visit = (input: unknown, key = ""): unknown => {
      if (SECRET_FIELD.test(key) && typeof input !== "boolean") return REDACTED;
      if (typeof input === "string") return redactText(input);
      if (input === null || typeof input !== "object") return input;
      if (input instanceof Error) {
        return { name: redactText(input.name), message: redactText(input.message), stack: input.stack ? redactText(input.stack) :   /\b(?:api[_-]?key|token|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|secret|authorization)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[A-Za-z0-9._~+\/-]{12,})/gi, };
      }
      if (seen.has(input)) return "[CIRCULAR_VALUE_REDACTED]";
      seen.add(input);
      if (Array.isArray(input)) return input.map((item) => visit(item));
      const output: Record<string, unknown> = {};
      for (const [childKey, childValue] of Object.entries(input as Record<string, unknown>)) {
        output[childKey] = visit(childValue, childKey);
      }
      return output;
    };
    return visit(value) as T;
  } catch {
    return UNSAFE as unknown as T;
  }
}

export function safeErrorForOutput(error: unknown): Readonly<{ name: string; message: string }> {
  try {
    if (error instanceof Error) return Object.freeze({ name: redactText(error.name), message: redactText(error.message) });
    return Object.freeze({ name: "Error", message: redactText(String(error)) });
  } catch {
    return Object.freeze({ name: "Error", message: UNSAFE });
  }
}

export interface HoldExportInput {
  title: string;
  reason: string;
  artifacts: readonly unknown[];
  nextSafeAction: string;
}
export function buildSafeHoldExport(input: HoldExportInput): Readonly<Record<string, unknown>> {
  return redactForOutput({
    status: "HOLD_EXPORT",
    title: input.title,
    reason: input.reason,
    artifacts: [...input.artifacts],
    nextSafeAction: input.nextSafeAction,
    externalExecution: "HOLD",
    secretValuesIncluded: false,
  }) as Readonly<Record<string, unknown>>;
}
