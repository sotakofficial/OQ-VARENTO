import React, { useEffect, useMemo, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { activeTopAds, getTopAdDelayMs, type TopAd } from "../../../packages/ads/src/top-ad-rotation";

export type { TopAd } from "../../../packages/ads/src/top-ad-rotation";

type Props = { enabled: boolean; ads: readonly TopAd[] };

export function TopAdBanner({ enabled, ads }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const activeAds = useMemo(() => activeTopAds(ads, now), [ads, now]);
  const current = activeAds.length ? activeAds[index % activeAds.length] : null;

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state === "active") setNow(Date.now());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!enabled || !foreground || !current) return;
    const delay = getTopAdDelayMs(current, Date.now());
    const timer = setTimeout(() => {
      const nextNow = Date.now();
      const remaining = activeTopAds(ads, nextNow);
      setNow(nextNow);
      setIndex((value) => remaining.length ? (value + 1) % remaining.length : 0);
    }, delay);
    return () => clearTimeout(timer);
  }, [ads, current, enabled, foreground, index]);

  if (!enabled || !current) return null;
  return (
    <View accessibilityRole="summary" accessibilityLiveRegion="polite" style={styles.banner}>
      <Text numberOfLines={2} style={styles.label}>{current.title}</Text>
      {current.description ? <Text numberOfLines={2} style={styles.description}>{current.description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: "100%",
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: "#171A22",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#8B7430",
    justifyContent: "center",
  },
  label: { color: "#E9D28C", fontSize: 12, fontWeight: "700", textAlign: "center" },
  description: { color: "#AEB8C8", fontSize: 10, textAlign: "center", marginTop: 2 },
});
