import { describe, expect, it, vi } from "vitest";
import { IdempotentStream } from "../../packages/owner-assistant/src/idempotentStream";

describe("P1-3 idempotent SSE/WS stream", () => {
  it("deduplicates by message_id + seq across SSE and WS", () => {
    const onEvent = vi.fn();
    const stream = new IdempotentStream({ onEvent });
    stream.ingest({ message_id: "m1", seq: 1, kind: "delta", content: "أهلاً", transport: "SSE" });
    expect(stream.ingest({ message_id: "m1", seq: 1, kind: "delta", content: "مكرر", transport: "WS" })).toEqual([]);
    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("buffers out-of-order events and delivers only contiguous sequence numbers", () => {
    const stream = new IdempotentStream();
    expect(stream.ingest({ message_id: "m2", seq: 2, kind: "delta", content: "الثاني" })).toEqual([]);
    const delivered = stream.ingest({ message_id: "m2", seq: 1, kind: "delta", content: "الأول" });
    expect(delivered.map((event) => event.seq)).toEqual([1, 2]);
    expect(stream.getLastEventId()).toBe("m2:2");
  });

  it("resumes from Last-Event-ID without replaying earlier events", () => {
    const stream = new IdempotentStream({ initialLastEventId: "resume-me:4" });
    expect(stream.ingest({ message_id: "resume-me", seq: 4, kind: "delta", content: "قديم" })).toEqual([]);
    expect(stream.ingest({ message_id: "resume-me", seq: 5, kind: "delta", content: "جديد" }).map((event) => event.seq)).toEqual([5]);
  });

  it("rejects invalid Last-Event-ID and mismatched event ids", () => {
    expect(() => new IdempotentStream({ initialLastEventId: "bad" })).toThrow("STREAM_LAST_EVENT_ID_INVALID");
    const stream = new IdempotentStream();
    expect(() => stream.ingest({ message_id: "m", seq: 1, event_id: "other:1", kind: "delta" })).toThrow("STREAM_EVENT_ID_MISMATCH");
  });

  it("redacts secrets and blocks unrequested code before delivery", () => {
    const stream = new IdempotentStream();
    const [event] = stream.ingest({
      message_id: "safe",
      seq: 1,
      kind: "delta",
      content: "token=supersecret123 contact admin@example.com ```const x = 1```"
    });
    expect(event?.content).not.toContain("supersecret123");
    expect(event?.content).not.toContain("admin@example.com");
    expect(event?.content).not.toContain("const x = 1");
    expect(event?.content).toContain("[REDACTED]");
  });

  it("blocks explicit code events by default", () => {
    const stream = new IdempotentStream();
    const [event] = stream.ingest({ message_id: "code", seq: 1, kind: "code", content: "private source" });
    expect(event?.content).toBe("[CODE BLOCK REDACTED]");
  });

  it("finalized and aborted streams reject all later events", () => {
    const finalized = new IdempotentStream();
    finalized.ingest({ message_id: "f", seq: 1, kind: "final", content: "تم" });
    expect(finalized.getState()).toBe("finalized");
    expect(finalized.ingest({ message_id: "f", seq: 2, kind: "delta", content: "late" })).toEqual([]);

    const aborted = new IdempotentStream();
    aborted.abort();
    expect(aborted.getState()).toBe("aborted");
    expect(aborted.ingest({ message_id: "a", seq: 1, kind: "delta", content: "late" })).toEqual([]);
  });
});
