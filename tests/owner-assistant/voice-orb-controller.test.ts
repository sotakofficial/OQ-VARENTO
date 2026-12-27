import { describe, expect, it } from "vitest";
import {
  VoiceOrbController,
  VOICE_BARGE_IN_MS,
  VOICE_VAD_SILENCE_MS
} from "../../packages/owner-assistant/src/voice-orb-controller";

describe("P1-3 voice orb controller", () => {
  it("uses the agreed VAD silence and barge-in windows", () => {
    expect(VOICE_VAD_SILENCE_MS).toBe(1400);
    expect(VOICE_BARGE_IN_MS).toBe(350);
  });

  it("keeps utterances in FIFO order and deduplicates queue ids", () => {
    const controller = new VoiceOrbController();
    controller.enqueue({ id: "1", text: "الأول" });
    controller.enqueue({ id: "1", text: "مكرر" });
    controller.enqueue({ id: "2", text: "الثاني" });
    expect(controller.getQueueLength()).toBe(2);
    expect(controller.dequeue()?.text).toBe("الأول");
    expect(controller.dequeue()?.text).toBe("الثاني");
  });

  it("triggers VAD completion only after 1400ms of silence", () => {
    const controller = new VoiceOrbController();
    controller.beginVoiceActivity(100);
    expect(controller.endVoiceActivity(1499)).toBe(false);
    controller.beginVoiceActivity(2000);
    expect(controller.endVoiceActivity(3400)).toBe(true);
  });

  it("allows barge-in only after 350ms while playback is active", () => {
    const controller = new VoiceOrbController();
    controller.setPlaybackActive(true);
    controller.beginVoiceActivity(1000);
    expect(controller.shouldBargeIn(1349)).toBe(false);
    expect(controller.shouldBargeIn(1350)).toBe(true);
    controller.setPlaybackActive(false);
    expect(controller.shouldBargeIn(1500)).toBe(false);
  });

  it("labels sandbox and fallback instead of claiming live voice", () => {
    const controller = new VoiceOrbController();
    expect(controller.getModeBadge("SANDBOX")).toBe("SANDBOX");
    expect(controller.getModeBadge("FALLBACK")).toBe("FALLBACK");
    expect(controller.getModeBadge("LIVE")).toBe("LIVE VOICE");
  });
});
