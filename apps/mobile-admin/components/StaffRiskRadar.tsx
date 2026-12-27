import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { EMPLOYEE_REGISTRY } from "../../../packages/agents/src/registry-23";
import { PROTECTION_TEAM_MATRIX } from "../../../packages/security/src/protection-teams";
import { checkRegistryIntegrity, riskActionLabel, type SafeRiskEvent } from "../../../packages/owner-assistant/src/control-plane-view-model";

export interface StaffRiskRadarProps {
  readonly sourceState: "connected" | "sandbox_mock" | "missing_credential";
  readonly events: readonly SafeRiskEvent[];
}

const palette = { text: "#F5F1E8", muted: "#AEB8C8", gold: "#D4AF37", line: "#1B2433", surface: "#0D1420", red: "#FF8C8C", amber: "#E5C36A" };
const sourceLabel = { connected: "مصدر خادم موثّق", sandbox_mock: "محاكاة", missing_credential: "بيانات اعتماد غير متاحة" } as const;

export function StaffRiskRadar({ sourceState, events }: StaffRiskRadarProps) {
  const critical = events.filter((event) => event.severity === "critical").length;
  const high = events.filter((event) => event.severity === "high").length;
  const registryIntegrity = checkRegistryIntegrity(EMPLOYEE_REGISTRY.map((employee) => employee.code), PROTECTION_TEAM_MATRIX.map((team) => team.actorId));
  return <View style={styles.panel}>
    <View style={styles.header}>
      <Text style={styles.title}>رادار الموظفين والمخاطر</Text>
      <Text style={styles.source}>{sourceLabel[sourceState]}</Text>
    </View>
    <View style={styles.metrics}>
      <View style={styles.metric}><Text style={styles.number}>{EMPLOYEE_REGISTRY.length}</Text><Text style={styles.caption}>موظف</Text></View>
      <View style={styles.metric}><Text style={styles.number}>{PROTECTION_TEAM_MATRIX.length}</Text><Text style={styles.caption}>فرق حماية</Text></View>
      <View style={styles.metric}><Text style={[styles.number, critical ? styles.danger : null]}>{critical}</Text><Text style={styles.caption}>حرج</Text></View>
      <View style={styles.metric}><Text style={[styles.number, high ? styles.warning : null]}>{high}</Text><Text style={styles.caption}>مرتفع</Text></View>
    </View>
    <View style={styles.integrityRow}>
      <Text style={styles.meta}>فحص اتساق السجلات محليًا</Text>
      <Text style={[styles.integrityState, registryIntegrity.state === "healthy" ? styles.healthy : styles.danger]}>{registryIntegrity.state === "healthy" ? "سليم" : "تعارض"}</Text>
    </View>
    {registryIntegrity.issues.map((issue) => <Text key={issue} style={styles.danger}>{issue}</Text>)}
    <Text style={styles.section}>فرق الحماية المستقلة</Text>
    {PROTECTION_TEAM_MATRIX.map((team) => <View key={team.teamId} style={styles.teamRow}>
      <View style={styles.teamCopy}><Text style={styles.teamName}>{team.name}</Text><Text style={styles.meta}>{team.actorId} · {team.environments.join(" / ")}</Text></View>
      <Text style={styles.meta}>منفصل</Text>
    </View>)}
    <Text style={styles.section}>الأحداث المسجلة</Text>
    {sourceState !== "connected" ? <Text style={styles.empty}>لا يوجد اتصال خادم موثّق؛ لا تُعرض تنبيهات تشغيلية مخمّنة.</Text>
      : events.length === 0 ? <Text style={styles.empty}>لا توجد أحداث تدقيق في النافذة التي أعادها الخادم.</Text>
      : events.slice(0, 20).map((event) => <View key={event.id} style={styles.event}>
        <View style={styles.eventTop}><Text style={styles.eventName}>{event.eventType}</Text><Text style={[styles.severity, event.severity === "critical" ? styles.danger : event.severity === "high" ? styles.warning : null]}>{event.severity}</Text></View>
        <Text style={styles.meta}>{event.resourceType}{event.resourceId ? " · " + event.resourceId : ""} · {event.createdAt}</Text>
        {event.employeeAgentId && <Text style={styles.meta}>الموظف: {event.employeeName || event.employeeAgentId} · المشروع: {event.projectName || event.projectId}</Text>}
        <Text style={styles.impact}>{event.impact}</Text>
        <Text style={styles.recommendation}>{riskActionLabel(event)}</Text>
        <Text style={styles.meta}>SHA-256: {event.evidenceSha256State === "not_attached" ? "غير مرفق بالمصدر الحالي" : "غير متحقق"}</Text>
      </View>)}
    <Text style={styles.disclaimer}>الرادار يعرض أحداث التدقيق المسموح بها فقط. لا ينفذ عزلًا أو تصعيدًا أو Kill Switch تلقائيًا.</Text>
  </View>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: "transparent", padding: 2 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  title: { color: palette.text, fontSize: 18, fontWeight: "800" },
  source: { color: palette.muted, fontSize: 10 },
  metrics: { flexDirection: "row", gap: 8, marginVertical: 14 },
  metric: { flex: 1, backgroundColor: palette.surface, borderRadius: 10, padding: 10, alignItems: "center" },
  number: { color: palette.gold, fontSize: 20, fontWeight: "800" },
  caption: { color: palette.muted, fontSize: 10, marginTop: 3 },
  integrityRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: palette.line },
  integrityState: { fontSize: 10, fontWeight: "700" },
  healthy: { color: "#91D6A9" },
  section: { color: palette.muted, fontSize: 12, fontWeight: "700", marginTop: 14, marginBottom: 7 },
  teamRow: { borderBottomColor: palette.line, borderBottomWidth: 1, paddingVertical: 9, flexDirection: "row", justifyContent: "space-between", gap: 10 },
  teamCopy: { flex: 1 },
  teamName: { color: palette.text, fontSize: 12, fontWeight: "700" },
  meta: { color: palette.muted, fontSize: 10, marginTop: 4 },
  empty: { color: palette.muted, backgroundColor: palette.surface, padding: 12, borderRadius: 10, fontSize: 12, lineHeight: 20 },
  event: { borderBottomColor: palette.line, borderBottomWidth: 1, paddingVertical: 10 },
  eventTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  eventName: { color: palette.text, fontSize: 12, fontWeight: "700", flex: 1 },
  severity: { color: palette.muted, fontSize: 10 },
  danger: { color: palette.red },
  warning: { color: palette.amber },
  impact: { color: palette.muted, fontSize: 11, lineHeight: 17, marginTop: 6 },
  recommendation: { color: palette.gold, fontSize: 11, marginTop: 6 },
  disclaimer: { color: palette.muted, fontSize: 10, lineHeight: 17, marginTop: 14 }
});
