export type VoiceOrbMode = "LIVE" | "SANDBOX" | "FALLBACK";
export type VoiceQueueItem = { readonly id: string; readonly text: string };

export const VOICE_VAD_SILENCE_MS = 1400;
export const VOICE_BARGE_IN_MS = 350;
export const VOICE_QUEUE_LIMIT = 32;

export class VoiceOrbController {
  private readonly queue: VoiceQueueItem[] = [];
  private speechStartedAt: number | null = null;
  private playbackActive = false;

  enqueue(item: VoiceQueueItem): void {
    if (!item.id.trim() || !item.text.trim()) throw new Error("VOICE_QUEUE_ITEM_INVALID");
    if (this.queue.some((queued) => queued.id === item.id)) return;
    if (this.queue.length >= VOICE_QUEUE_LIMIT) throw new Error("VOICE_QUEUE_FULL");
    this.queue.push(item);
  }

  dequeue(): VoiceQueueItem | undefined { return this.queue.shift(); }
  getQueueLength(): number { return this.queue.length; }

  beginVoiceActivity(atMs: number): void {
    if (!Number.isFinite(atMs) || atMs < 0) throw new Error("VOICE_TIMESTAMP_INVALID");
    this.speechStartedAt = atMs;
  }

  endVoiceActivity(atMs: number): boolean {
    if (this.speechStartedAt === null) return false;
    const elapsed = atMs - this.speechStartedAt;
    this.speechStartedAt = null;
    return elapsed >= VOICE_VAD_SILENCE_MS;
  }

  setPlaybackActive(active: boolean): void { this.playbackActive = active; }

  shouldBargeIn(atMs: number): boolean {
    return this.playbackActive &&
      this.speechStartedAt !== null &&
      atMs - this.speechStartedAt >= VOICE_BARGE_IN_MS;
  }

  getModeBadge(mode: VoiceOrbMode): string {
    return mode === "LIVE" ? "LIVE VOICE" : mode === "SANDBOX" ? "SANDBOX" : "FALLBACK";
  }
}
