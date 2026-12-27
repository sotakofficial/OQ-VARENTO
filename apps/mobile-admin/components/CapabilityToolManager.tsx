import React, { useState } from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import { createCapabilityProposal, PLATFORM_CAPABILITY_REGISTRY, type PlatformCapabilityDefinition } from "../../../packages/agents/src/platform-capability-registry";

const palette = { text: "#F5F1E8", muted: "#AEB8C8", gold: "#D4AF37", line: "#1B2433", surface: "#0D1420", red: "#FF8C8C" };
const stateLabel = { sandbox_mock: "محاكاة محلية", contract_only: "عقد توسّع فقط", locked: "مقفول" } as const;

export function CapabilityToolManager() {
  const [proposal, setProposal] = useState<string | null>(null);
  function propose(item: PlatformCapabilityDefinition) {
    const result = createCapabilityProposal(item.id);
    setProposal("تم إعداد مقترح " + result.capabilityId + " فقط. لم تُمنح صلاحية ولم يبدأ تنفيذ.");
  }
  return <View style={styles.panel}>
    <Text style={styles.title}>مدير القدرات والأدوات</Text>
    <Text style={styles.subtitle}>سجل قابل للتوسع عبر Adapters. الإضافة هنا مقترح مراجعة فقط ولا تغيّر صلاحيات الموظفين.</Text>
    {PLATFORM_CAPABILITY_REGISTRY.map((item) => <View key={item.id} style={styles.item}>
      <View style={styles.top}><Text style={styles.name}>{item.label}</Text><Text style={[styles.state, item.state === "locked" && styles.locked]}>{stateLabel[item.state]}</Text></View>
      <Text style={styles.meta}>{item.id} · {item.domain}</Text>
      <Text style={styles.description}>{item.description}</Text>
      <Text style={styles.meta}>موافقة مالك: {item.requiresOwnerApproval ? "مطلوبة" : "غير مطلوبة"} · 4-Eyes: {item.requiresFourEyes ? "مطلوبة" : "حسب السياسة"}</Text>
      <Pressable style={styles.propose} onPress={() => propose(item)}><Text style={styles.proposeText}>اقتراح مراجعة القدرة</Text></Pressable>
    </View>)}
    {proposal ? <Text style={styles.proposal}>{proposal}</Text> : null}
    <Text style={styles.disclaimer}>النشر والشراء والدفع والسحب والكتابة الخارجية تظل مقفلة بـ Fail-Closed، ولا يوجد Fallback مدفوع.</Text>
  </View>;
}

const styles = StyleSheet.create({
  panel: { padding: 2 },
  title: { color: palette.text, fontSize: 18, fontWeight: "800" },
  subtitle: { color: palette.muted, fontSize: 11, marginTop: 6, lineHeight: 18 },
  item: { borderBottomColor: palette.line, borderBottomWidth: 1, paddingVertical: 11 },
  top: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  name: { color: palette.text, fontWeight: "700", fontSize: 12, flex: 1 },
  state: { color: palette.gold, fontSize: 10 },
  locked: { color: palette.red },
  meta: { color: palette.muted, fontSize: 10, marginTop: 5 },
  description: { color: palette.muted, fontSize: 11, lineHeight: 18, marginTop: 5 },
  propose: { alignSelf: "flex-start", borderColor: palette.line, borderWidth: 1, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 9, marginTop: 7 },
  proposeText: { color: palette.muted, fontSize: 10 },
  proposal: { color: palette.gold, fontSize: 11, marginTop: 12 },
  disclaimer: { color: palette.muted, fontSize: 10, lineHeight: 17, marginTop: 14 }
});
