import React, { useState } from "react";
import { Pressable, Text, TextInput, View, StyleSheet } from "react-native";
import { createCapabilityProposal, PLATFORM_CAPABILITY_REGISTRY, type PlatformCapabilityDefinition } from "../../../packages/agents/src/platform-capability-registry";
import { createEmployeeExpansionProposal } from "../../../packages/agents/src/owner-command-router";

const palette = { text: "#F5F1E8", muted: "#AEB8C8", gold: "#D4AF37", line: "#1B2433", surface: "#0D1420", red: "#FF8C8C" };
const stateLabel = { sandbox_mock: "محاكاة محلية", contract_only: "عقد توسّع فقط", connected: "متصل", locked: "مقفول" } as const;

export function CapabilityToolManager() {
  const [proposal, setProposal] = useState<string | null>(null);
  const [projectId, setProjectId] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [objective, setObjective] = useState("");
  const [employeeProposal, setEmployeeProposal] = useState<string | null>(null);
  function proposeEmployeeExpansion() {
    try {
      const result = createEmployeeExpansionProposal({ projectId, specialty, objective });
      setEmployeeProposal("مقترح فقط · مشروع " + result.projectId + " · تخصص " + result.specialty + " · tenant يُربط من جلسة الخادم · employee_agent_id ينشئه الخادم بعد موافقة المالك و4-Eyes. لم يتغير السجل ولم يبدأ تنفيذ.");
    } catch {
      setEmployeeProposal("أدخل Project ID والتخصص والهدف بشكل صحيح.");
    }
  }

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
    <View style={styles.expansion}>
      <Text style={styles.expansionTitle}>اقتراح بناء أو توسيع موظف</Text>
      <TextInput value={projectId} onChangeText={setProjectId} placeholder="Project ID" placeholderTextColor="#778397" style={styles.input} autoCapitalize="none" />
      <TextInput value={specialty} onChangeText={setSpecialty} placeholder="التخصص المطلوب" placeholderTextColor="#778397" style={styles.input} />
      <TextInput value={objective} onChangeText={setObjective} placeholder="الهدف ونطاق المهمة" placeholderTextColor="#778397" style={[styles.input, styles.multiline]} multiline />
      <Pressable style={styles.propose} onPress={proposeEmployeeExpansion}><Text style={styles.proposeText}>تجهيز مقترح موظف</Text></Pressable>
      {employeeProposal ? <Text style={styles.proposal}>{employeeProposal}</Text> : null}
    </View>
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
  proposal: { color: palette.gold, fontSize: 11, marginTop: 12, lineHeight: 18 },
  expansion: { borderTopColor: palette.line, borderTopWidth: 1, marginTop: 16, paddingTop: 13 },
  expansionTitle: { color: palette.text, fontSize: 12, fontWeight: "700", marginBottom: 7 },
  input: { backgroundColor: "#080D17", color: palette.text, borderColor: palette.line, borderWidth: 1, borderRadius: 8, padding: 9, fontSize: 11, marginTop: 6 },
  multiline: { minHeight: 64, textAlignVertical: "top" },
  disclaimer: { color: palette.muted, fontSize: 10, lineHeight: 17, marginTop: 14 }
});
