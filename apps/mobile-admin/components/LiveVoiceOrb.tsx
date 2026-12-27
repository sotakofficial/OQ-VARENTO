import React, { useEffect, useRef, useState } from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import {
  VoiceOrbController,
  VOICE_BARGE_IN_MS,
  VOICE_VAD_SILENCE_MS,
  type VoiceOrbMode,
  type VoiceQueueItem
} from "../../../packages/owner-assistant/src/voice-orb-controller";

const palette = { gold: "#D4AF37", ink: "#080D17", text: "#F5F1E8", muted: "#AEB8C8", green: "#91D6A9" };

export interface LiveVoiceOrbProps {
  readonly mode?: VoiceOrbMode;
  readonly locale?: "ar-EG" | "ar-SA";
  readonly playbackActive?: boolean;
  readonly queuedUtterances?: readonly VoiceQueueItem[];
  readonly onStartListening?: () => void;
  readonly onStopListening?: () => void;
  readonly onInterrupt?: () => void;
  readonly onUtteranceReady?: (item: VoiceQueueItem) => void;
  readonly compact?: boolean;
}

export function LiveVoiceOrb({
  mode = "SANDBOX",
  locale = "ar-EG",
  playbackActive = false,
  queuedUtterances = [],
  onStartListening,
  onStopListening,
  onInterrupt,
  onUtteranceReady,
  compact = false
}: LiveVoiceOrbProps) {
  const controller = useRef(new VoiceOrbController()).current;
  const seenQueueIds = useRef(new Set<string>());
  const [listening, setListening] = useState(false);
  const [bargeReady, setBargeReady] = useState(false);
  const [vadReady, setVadReady] = useState(false);
  const [queueCount, setQueueCount] = useState(0);
  const pressStartedAt = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    controller.setPlaybackActive(playbackActive);
    for (const item of queuedUtterances) {
      if (!seenQueueIds.current.has(item.id)) {
        controller.enqueue(item);
        seenQueueIds.current.add(item.id);
      }
    }
    setQueueCount(controller.getQueueLength());
  }, [controller, playbackActive, queuedUtterances]);

  useEffect(() => () => timers.current.forEach((timer) => clearTimeout(timer)), []);

  function beginPress() {
    pressStartedAt.current = Date.now();
    controller.beginVoiceActivity(pressStartedAt.current);
    setListening(true);
    setVadReady(false);
    setBargeReady(false);
    onStartListening?.();
    if (playbackActive) {
      timers.current.push(setTimeout(() => {
        const started = pressStartedAt.current;
        if (started !== null && controller.shouldBargeIn(Date.now())) {
          setBargeReady(true);
          onInterrupt?.();
        }
      }, VOICE_BARGE_IN_MS));
    }
  }

  function endPress() {
    const now = Date.now();
    controller.endVoiceActivity(now);
    pressStartedAt.current = null;
    setListening(false);
    onStopListening?.();
    timers.current.push(setTimeout(() => {
      setVadReady(true);
      const next = controller.dequeue();
      if (next) onUtteranceReady?.(next);
      setQueueCount(controller.getQueueLength());
    }, VOICE_VAD_SILENCE_MS));
  }

  const badge = controller.getModeBadge(mode);
  const fallback = mode !== "LIVE";
  return (
    <View style={[styles.wrap, compact && styles.compactWrap]}>
      {!compact && <View style={styles.header}>
        <Text style={styles.title}>المحادثة الصوتية · {locale}</Text>
        <Text style={[styles.badge, fallback ? styles.fallback : styles.live]}>{badge}</Text>
      </View>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="اضغط لبدء التحدث بالعربية"
        onPressIn={beginPress}
        onPressOut={endPress}
        style={[styles.orb, compact && styles.compactOrb, listening && styles.orbActive]}
      >
        <View style={[styles.core, compact && styles.compactCore, listening && styles.coreActive]} />
        <Text style={styles.orbText}>{compact ? (listening ? "…" : "صوت") : (listening ? "أستمع إليك…" : "اضغط للتحدث")}</Text>
      </Pressable>
      {!compact && <>
        <Text style={styles.meta}>
          {listening ? "التقاط الصوت · VAD" : vadReady ? "انتهت مهلة الصمت" : "جاهز"}
          {" · "}VAD {VOICE_VAD_SILENCE_MS}ms
        </Text>
        {playbackActive && <Text style={styles.meta}>Barge-In {VOICE_BARGE_IN_MS}ms {bargeReady ? "· متاح" : "· انتظار"}</Text>}
        <Text style={styles.meta}>طابور FIFO: {queueCount}</Text>
        {fallback && <Text style={styles.warning}>لا يوجد مزود صوت حي متصل — {mode === "SANDBOX" ? "محاكاة Sandbox" : "وضع Fallback"}</Text>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: "#0B1220", borderColor: "#293449", borderWidth: 1, borderRadius: 14, padding: 13, marginVertical: 8 },
  compactWrap: { backgroundColor: "transparent", borderWidth: 0, padding: 0, marginVertical: 0, width: 48, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: palette.text, fontWeight: "900", fontSize: 15 },
  badge: { overflow: "hidden", borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, fontSize: 10, fontWeight: "900" },
  fallback: { color: "#FFE4A3", backgroundColor: "#493711" },
  live: { color: "#082014", backgroundColor: palette.green },
  orb: { alignSelf: "center", width: 116, height: 116, borderRadius: 58, borderWidth: 2, borderColor: palette.gold, backgroundColor: palette.ink, alignItems: "center", justifyContent: "center", marginVertical: 12 },
  compactOrb: { width: 42, height: 42, borderRadius: 21, marginVertical: 0, borderWidth: 1 },
  orbActive: { backgroundColor: "#2A210B", borderWidth: 4 },
  core: { width: 32, height: 32, borderRadius: 16, backgroundColor: palette.gold, marginBottom: 7 },
  compactCore: { width: 9, height: 9, borderRadius: 5, marginBottom: 2 },
  coreActive: { transform: [{ scale: 1.25 }] },
  orbText: { color: palette.text, fontWeight: "800", fontSize: 11 },
  meta: { color: palette.muted, fontSize: 11, textAlign: "center", marginTop: 4 },
  warning: { color: "#FFE4A3", backgroundColor: "#30240D", padding: 8, borderRadius: 7, textAlign: "center", fontSize: 11, marginTop: 8 }
});
