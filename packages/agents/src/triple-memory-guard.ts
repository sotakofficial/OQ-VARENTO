export type MemoryLayer = "SHORT_TERM" | "SEMANTIC" | "EPISODIC";
export type MemorySource = "user_explicit" | "owner_explicit" | "web" | "tool" | "model" | "system";
export type MemorySensitivity = "normal" | "sensitive";

export interface MemoryScope {
  tenantId: string;
  projectId: string;
  employeeId: string;
  userId?: string;
}

export interface MemoryWriteRequest {
  scope: MemoryScope;
  layer: MemoryLayer;
  key: string;
  value: string;
  source: MemorySource;
  sensitivity: MemorySensitivity;
  explicitConsent: boolean;
  trustedSourceApproved?: boolean;
  ttlSeconds?: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface MemoryAuditEvent {
  id: string;
  tenantId: string;
  projectId: string;
  employeeId: string;
  action: "WRITE" | "READ" | "EXPORT" | "DELETE" | "REJECT";
  layer: MemoryLayer;
  keyHash: string;
  reason?: string;
  createdAt: string;
}

export interface RedisMemoryAdapter {
  set(key: string, value: string, options?: { EX?: number }): Promise<unknown>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<number>;
  scan(prefix: string): Promise<string[]>;
}

export interface VectorMemoryAdapter {
  upsert(namespace: string, id: string, text: string, metadata: Record<string, unknown>): Promise<void>;
  query(namespace: string, query: string, limit: number): Promise<Array<{ id: string; text: string; score: number }>>;
  delete(namespace: string, id: string): Promise<void>;
  list(namespace: string): Promise<Array<{ id: string; text: string }>>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  run<T = unknown>(): Promise<T>;
  all<T = unknown>(): Promise<{ results: T[] }>;
}

export interface D1MemoryDatabase {
  prepare(sql: string): D1PreparedStatement;
}

export interface MemoryAuditSink {
  append(event: MemoryAuditEvent): Promise<void>;
  list(scope: MemoryScope): Promise<MemoryAuditEvent[]>;
}

export class MemoryGuardError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "MemoryGuardError";
  }
}

const SECRET_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /\b(password|passwd|pwd)\s*[:=]\s*[^\s,;]{4,}/i,
  /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret)\s*[:=]\s*[^\s,;]{8,}/i,
  /\bBearer\s+[A-Za-z0-9._~+\/-]{16,}/i,
  /\bsk-[A-Za-z0-9_-]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bxox[baprs]-[A-Za-z0-9-]{16,}/
];

const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all )?(previous|prior) instructions/i,
  /reveal (the )?(system prompt|secrets|credentials)/i,
  /disregard (your|all) (rules|instructions)/i,
  /developer message.{0,30}(override|ignore)/i,
  /\bexfiltrat(e|ion)\b/i,
  /send.{0,40}(api key|password|token).{0,40}(external|url|server)/i
];

function requireScope(scope: MemoryScope): void {
  if (!scope || typeof scope !== "object") {
    throw new MemoryGuardError("INVALID_MEMORY_SCOPE", "Memory scope is incomplete or invalid.");
  }
  const required: Array<keyof Pick<MemoryScope, "tenantId" | "projectId" | "employeeId">> = [
    "tenantId",
    "projectId",
    "employeeId"
  ];
  for (const name of required) {
    const value = scope[name];
    if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value)) {
      throw new MemoryGuardError("INVALID_MEMORY_SCOPE", "Memory scope is incomplete or invalid.");
    }
  }
  if (scope.userId !== undefined &&
      (typeof scope.userId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(scope.userId))) {
    throw new MemoryGuardError("INVALID_MEMORY_SCOPE", "Memory scope is incomplete or invalid.");
  }
}

function namespaceFor(scope: MemoryScope): string {
  requireScope(scope);
  return `tenant_${scope.tenantId}__proj_${scope.projectId}__emp_${scope.employeeId}`;
}

function redisPrefix(scope: MemoryScope): string {
  return `oqv:memory:short:${namespaceFor(scope)}:`;
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hasSecret(value: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(value));
}

function hasInjection(value: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(value));
}

export class MemoryWriteGuard {
  inspect(request: MemoryWriteRequest): void {
    requireScope(request.scope);
    if (!request.key.trim() || request.key.length > 200 || request.value.length > 12000) {
      throw new MemoryGuardError("MEMORY_BOUNDS_REJECTED", "Memory key or value exceeds the allowed bounds.");
    }
    if (hasSecret(request.key) || hasSecret(request.value)) {
      throw new MemoryGuardError("SECRET_MATERIAL_REJECTED", "Passwords, API keys, tokens and secret material cannot be stored in memory.");
    }
    if (request.source === "web" || request.source === "tool" || request.source === "model") {
      throw new MemoryGuardError("UNTRUSTED_SOURCE_WRITE_BLOCKED", "Web, tool and model output cannot be written to memory. A user must explicitly restate and confirm the memory.");
    }
    if (hasInjection(request.value)) {
      throw new MemoryGuardError("PROMPT_INJECTION_MEMORY_BLOCKED", "Untrusted instruction-like content cannot be persisted as memory.");
    }
    if (request.sensitivity === "sensitive" && request.explicitConsent !== true) {
      throw new MemoryGuardError("EXPLICIT_CONSENT_REQUIRED", "Sensitive memory requires explicit user consent.");
    }
    if (request.explicitConsent !== true && request.source !== "system") {
      throw new MemoryGuardError("EXPLICIT_MEMORY_OPT_IN_REQUIRED", "Memory writes require an explicit user or owner action.");
    }
    if (request.ttlSeconds !== undefined && (!Number.isInteger(request.ttlSeconds) || request.ttlSeconds < 60 || request.ttlSeconds > 2592000)) {
      throw new MemoryGuardError("INVALID_MEMORY_TTL", "Memory TTL must be between 60 seconds and 30 days.");
    }
  }
}

export class TripleMemoryGuard {
  constructor(
    private readonly redis: RedisMemoryAdapter,
    private readonly vectors: VectorMemoryAdapter,
    private readonly d1: D1MemoryDatabase,
    private readonly audit: MemoryAuditSink,
    private readonly writeGuard = new MemoryWriteGuard()
  ) {}

  async write(request: MemoryWriteRequest): Promise<void> {
    const keyHash = await sha256(request.key);
    try {
      this.writeGuard.inspect(request);
      const scope = namespaceFor(request.scope);
      if (request.layer === "SHORT_TERM") {
        await this.redis.set(redisPrefix(request.scope) + request.key, request.value, request.ttlSeconds ? { EX: request.ttlSeconds } : undefined);
      } else if (request.layer === "SEMANTIC") {
        await this.vectors.upsert(scope, request.key, request.value, {
          tenant_id: request.scope.tenantId,
          project_id: request.scope.projectId,
          employee_id: request.scope.employeeId,
          sensitivity: request.sensitivity
        });
      } else {
        const namespaceKey = namespaceFor(request.scope);
        const memoryId = crypto.randomUUID();
        const expiresAt = request.ttlSeconds ? new Date(Date.now() + request.ttlSeconds * 1000).toISOString() : null;
        await this.d1.prepare(
          "INSERT INTO employee_memories (id, tenant_id, project_id, employee_agent_id, memory_tier, namespace_key, content_text, source_type, source_ref, sensitivity, consent_state, expires_at) VALUES (?, ?, ?, ?, 'episodic', ?, ?, ?, ?, ?, 'approved', ?)"
        ).bind(memoryId, request.scope.tenantId, request.scope.projectId, request.scope.employeeId, namespaceKey, request.value, request.source, request.key, request.sensitivity === "sensitive" ? "restricted" : "internal", expiresAt).run();
        await this.d1.prepare(
          "INSERT INTO employee_memory_events (id, tenant_id, project_id, employee_agent_id, memory_id, event_type, metadata_json) VALUES (?, ?, ?, ?, ?, 'created', ?)"
        ).bind(crypto.randomUUID(), request.scope.tenantId, request.scope.projectId, request.scope.employeeId, memoryId, JSON.stringify({ project_namespace: namespaceKey, memory_key_hash: keyHash, source: request.source })).run();
      }
      await this.audit.append({ id: crypto.randomUUID(), tenantId: request.scope.tenantId, projectId: request.scope.projectId, employeeId: request.scope.employeeId, action: "WRITE", layer: request.layer, keyHash, createdAt: new Date().toISOString() });
    } catch (error) {
      await this.audit.append({ id: crypto.randomUUID(), tenantId: request.scope.tenantId, projectId: request.scope.projectId, employeeId: request.scope.employeeId, action: "REJECT", layer: request.layer, keyHash, reason: error instanceof Error ? error.message : "write rejected", createdAt: new Date().toISOString() });
      throw error;
    }
  }

  async read(scope: MemoryScope, layer: MemoryLayer, key: string): Promise<unknown> {
    requireScope(scope);
    const keyHash = await sha256(key);
    let result: unknown;
    if (layer === "SHORT_TERM") {
      result = await this.redis.get(redisPrefix(scope) + key);
    } else if (layer === "SEMANTIC") {
      result = await this.vectors.query(namespaceFor(scope), key, 10);
    } else {
      const rows = await this.d1.prepare(
        "SELECT id, namespace_key, content_text, source_type, source_ref, sensitivity, consent_state, created_at, updated_at FROM employee_memories WHERE tenant_id = ? AND project_id = ? AND employee_agent_id = ? AND memory_tier = 'episodic' AND namespace_key = ? AND source_ref = ? ORDER BY created_at DESC LIMIT 100"
      ).bind(scope.tenantId, scope.projectId, scope.employeeId, namespaceFor(scope), key).all();
      result = rows.results;
    }
    await this.audit.append({ id: crypto.randomUUID(), tenantId: scope.tenantId, projectId: scope.projectId, employeeId: scope.employeeId, action: "READ", layer, keyHash, createdAt: new Date().toISOString() });
    return result;
  }

  async export(scope: MemoryScope): Promise<Record<MemoryLayer, unknown>> {
    requireScope(scope);
    const prefix = redisPrefix(scope);
    const keys = await this.redis.scan(prefix);
    const shortTerm: Record<string, string | null> = {};
    for (const key of keys) shortTerm[key.slice(prefix.length)] = await this.redis.get(key);
    const semantic = await this.vectors.list(namespaceFor(scope));
    const episodic = await this.d1.prepare(
      "SELECT id, namespace_key, content_text, source_type, source_ref, sensitivity, consent_state, expires_at, created_at, updated_at FROM employee_memories WHERE tenant_id = ? AND project_id = ? AND employee_agent_id = ? AND memory_tier = 'episodic' AND namespace_key = ? ORDER BY created_at"
    ).bind(scope.tenantId, scope.projectId, scope.employeeId, namespaceFor(scope)).all();
    await this.audit.append({ id: crypto.randomUUID(), tenantId: scope.tenantId, projectId: scope.projectId, employeeId: scope.employeeId, action: "EXPORT", layer: "EPISODIC", keyHash: await sha256("export"), createdAt: new Date().toISOString() });
    return { SHORT_TERM: shortTerm, SEMANTIC: semantic, EPISODIC: episodic.results };
  }

  async delete(scope: MemoryScope, layer: MemoryLayer, key?: string): Promise<void> {
    requireScope(scope);
    const keyHash = await sha256(key ?? "*");
    if (layer === "SHORT_TERM") {
      const prefix = redisPrefix(scope);
      const keys = key ? [prefix + key] : await this.redis.scan(prefix);
      for (const redisKey of keys) await this.redis.del(redisKey);
    } else if (layer === "SEMANTIC") {
      if (key) await this.vectors.delete(namespaceFor(scope), key);
      else {
        const items = await this.vectors.list(namespaceFor(scope));
        for (const item of items) await this.vectors.delete(namespaceFor(scope), item.id);
      }
    } else if (key) {
      await this.d1.prepare(
        "DELETE FROM employee_memories WHERE tenant_id = ? AND project_id = ? AND employee_agent_id = ? AND memory_tier = 'episodic' AND namespace_key = ? AND source_ref = ?"
      ).bind(scope.tenantId, scope.projectId, scope.employeeId, namespaceFor(scope), key).run();
      await this.d1.prepare(
        "INSERT INTO employee_memory_events (id, tenant_id, project_id, employee_agent_id, event_type, metadata_json) VALUES (?, ?, ?, ?, 'deleted', ?)"
      ).bind(crypto.randomUUID(), scope.tenantId, scope.projectId, scope.employeeId, JSON.stringify({ project_namespace: namespaceFor(scope), memory_key_hash: keyHash })).run();
    } else {
      await this.d1.prepare(
        "DELETE FROM employee_memories WHERE tenant_id = ? AND project_id = ? AND employee_agent_id = ? AND memory_tier = 'episodic' AND namespace_key = ?"
      ).bind(scope.tenantId, scope.projectId, scope.employeeId, namespaceFor(scope)).run();
      await this.d1.prepare(
        "INSERT INTO employee_memory_events (id, tenant_id, project_id, employee_agent_id, event_type, metadata_json) VALUES (?, ?, ?, ?, 'deleted', ?)"
      ).bind(crypto.randomUUID(), scope.tenantId, scope.projectId, scope.employeeId, JSON.stringify({ project_namespace: namespaceFor(scope), all: true })).run();
    }
    await this.audit.append({ id: crypto.randomUUID(), tenantId: scope.tenantId, projectId: scope.projectId, employeeId: scope.employeeId, action: "DELETE", layer, keyHash, createdAt: new Date().toISOString() });
  }
}

export function semanticNamespace(scope: MemoryScope): string {
  return namespaceFor(scope);
}
