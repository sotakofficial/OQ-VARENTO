import { redactSensitiveText } from "../../security/src/dlp-redactor";

export type OwnerStreamKind = "delta" | "status" | "reference" | "final" | "code";
export type OwnerStreamTransport = "SSE" | "WS";

export interface OwnerStreamEvent {
  readonly message_id: string;
  readonly seq: number;
  readonly event_id?: string;
  readonly transport?: OwnerStreamTransport;
  readonly kind: OwnerStreamKind;
  readonly content?: string;
}

export interface SafeOwnerStreamEvent extends OwnerStreamEvent {
  readonly event_id: string;
  readonly content?: string;
}

export interface IdempotentStreamOptions {
  readonly onEvent?: (event: SafeOwnerStreamEvent) => void;
  readonly initialLastEventId?: string;
  /** Code is blocked by default. Enabling it still does not bypass DLP redaction. */
  readonly allowCode?: boolean;
}

function parseLastEventId(value: string): { messageId: string; seq: number } {
  const splitAt = value.lastIndexOf(":");
  if (splitAt <= 0) throw new Error("STREAM_LAST_EVENT_ID_INVALID");
  const messageId = value.slice(0, splitAt);
  const seq = Number(value.slice(splitAt + 1));
  if (!messageId.trim() || !Number.isSafeInteger(seq) || seq < 0) {
    throw new Error("STREAM_LAST_EVENT_ID_INVALID");
  }
  return { messageId, seq };
}

function stripUnrequestedCode(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, "[CODE BLOCK REDACTED]")
    .replace(/`[^`\n]+`/g, "[INLINE CODE REDACTED]");
}

export class IdempotentStream {
  private readonly lastSeq = new Map<string, number>();
  private readonly pending = new Map<string, Map<number, SafeOwnerStreamEvent>>();
  private readonly seen = new Set<string>();
  private readonly onEvent: ((event: SafeOwnerStreamEvent) => void) | undefined;
  private readonly allowCode: boolean;
  private closed: "open" | "finalized" | "aborted" = "open";
  private latestEventId: string | null = null;

  constructor(options: IdempotentStreamOptions = {}) {
    this.onEvent = options.onEvent;
    this.allowCode = options.allowCode === true;
    if (options.initialLastEventId) this.resume(options.initialLastEventId);
  }

  ingest(event: OwnerStreamEvent): readonly SafeOwnerStreamEvent[] {
    if (this.closed !== "open") return [];
    if (!event || typeof event.message_id !== "string" || !event.message_id.trim() ||
        !Number.isSafeInteger(event.seq) || event.seq < 1) {
      throw new Error("STREAM_EVENT_INVALID");
    }
    const eventId = event.event_id ?? `${event.message_id}:${event.seq}`;
    if (eventId !== `${event.message_id}:${event.seq}`) {
      throw new Error("STREAM_EVENT_ID_MISMATCH");
    }
    const key = eventId;
    if (this.seen.has(key)) return [];
    const last = this.lastSeq.get(event.message_id) ?? 0;
    if (event.seq <= last) {
      this.seen.add(key);
      return [];
    }

    const safeContent = event.kind === "code" && !this.allowCode
      ? "[CODE BLOCK REDACTED]"
      : redactSensitiveText(event.kind === "code" ? (event.content ?? "") : stripUnrequestedCode(event.content ?? ""));
    const safeEvent: SafeOwnerStreamEvent = {
      message_id: event.message_id,
      seq: event.seq,
      event_id: eventId,
      transport: event.transport ?? "SSE",
      kind: event.kind,
      ...(safeContent ? { content: safeContent } : {})
    };

    let queue = this.pending.get(event.message_id);
    if (!queue) {
      queue = new Map<number, SafeOwnerStreamEvent>();
      this.pending.set(event.message_id, queue);
    }
    queue.set(event.seq, safeEvent);
    const delivered: SafeOwnerStreamEvent[] = [];
    let expected = (this.lastSeq.get(event.message_id) ?? 0) + 1;
    while (queue.has(expected)) {
      const next = queue.get(expected)!;
      queue.delete(expected);
      this.seen.add(next.event_id);
      this.lastSeq.set(event.message_id, expected);
      this.latestEventId = next.event_id;
      delivered.push(next);
      this.onEvent?.(next);
      expected += 1;
      if (next.kind === "final") {
        this.finalize();
        break;
      }
    }
    if (queue.size === 0) this.pending.delete(event.message_id);
    return delivered;
  }

  resume(lastEventId: string): void {
    if (this.closed !== "open") throw new Error("STREAM_ALREADY_CLOSED");
    const parsed = parseLastEventId(lastEventId);
    const current = this.lastSeq.get(parsed.messageId) ?? 0;
    if (parsed.seq < current) throw new Error("STREAM_RESUME_REGRESSION");
    this.lastSeq.set(parsed.messageId, parsed.seq);
    this.latestEventId = lastEventId;
    const queue = this.pending.get(parsed.messageId);
    if (queue) {
      for (const seq of queue.keys()) if (seq <= parsed.seq) queue.delete(seq);
      if (queue.size === 0) this.pending.delete(parsed.messageId);
    }
  }

  finalize(): void {
    if (this.closed === "open") {
      this.closed = "finalized";
      this.pending.clear();
    }
  }

  abort(): void {
    if (this.closed === "open") {
      this.closed = "aborted";
      this.pending.clear();
    }
  }

  getLastEventId(): string | null { return this.latestEventId; }
  getState(): "open" | "finalized" | "aborted" { return this.closed; }
}
