import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { ThinkingAccordion } from "./ThinkingAccordion";
import type { SafeWorkspaceRun } from "../../../packages/owner-assistant/src/control-plane-view-model";

export interface WorkspaceExecutionStageProps {
  readonly sourceState: "connected" | "sandbox_mock" | "missing_credential";
  readonly runs: readonly SafeWorkspaceRun[];
}

const palette = { text: "#F5F1E8", muted: "#AEB8C8", gold: "#D4AF37", line: "#1B2433", surface: "#0D1420" };
const statusLabel: Record<SafeWorkspaceRun["status"], string> = {
  queued: "معلق", running: "قيد التنفيذ", succeeded: "مكتمل", failed: "فشل", cancelled: "ملغى", unknown: "غير معروف"
};

export function WorkspaceExecutionStage({ sourceState, runs }: WorkspaceExecutionStageProps) {
  const steps = runs.slice(0, 12).map((run) => ({
    id: run.id,
    label: run.employeeName + " · " + run.projectName,
    status: run.status === "succeeded" ? "completed" as const : run.status === "failed" || run.status === "cancelled" ? "blocked" as const : "queued" as const,
    summary: "النطاق الثلاثي متحقق في استعلام الخادم. الحالة: " + statusLabel[run.status]
  }));
  return <View style={styles.panel}>
    <Text style={styles.title}>مساحة تنفيذ المشروع</Text>
    <Text style={styles.subtitle}>{sourceState === "connected" ? "قراءة من سجلات الخادم المقيّدة بالنطاق الثلاثي." : "لا توجد بيانات تنفيذ حية متاحة."}</Text>
    <ThinkingAccordion steps={steps} />
    {sourceState !== "connected" || runs.length === 0
      ? <Text style={styles.empty}>لا توجد مهام تنفيذ موثقة لعرضها حاليًا. لن ننشئ مهمة أو نشغّل موظفًا من هذه الشاشة.</Text>
      : runs.slice(0, 30).map((run) => <View key={run.id} style={styles.row}>
        <View style={styles.rowMain}>
          <Text style={styles.runTitle}>{run.employeeName} · {run.projectName}</Text>
          <Text style={styles.meta}>{run.employeeAgentId} · {run.projectId}</Text>
          <Text style={styles.meta}>{run.startedAt || "وقت البدء غير متاح"}</Text>
        </View>
        <Text style={styles.status}>{statusLabel[run.status]}</Text>
      </View>)}
    <Text style={styles.disclaimer}>لا يتم عرض output_json أو stack traces أو تفاصيل الأخطاء أو أي محتوى خارج tenant_id + project_id + employee_agent_id.</Text>
  </View>;
}

const styles = StyleSheet.create({
  panel: { padding: 2 },
  title: { color: palette.text, fontSize: 18, fontWeight: "800" },
  subtitle: { color: palette.muted, fontSize: 11, marginTop: 6, lineHeight: 18 },
  empty: { backgroundColor: palette.surface, borderRadius: 10, color: palette.muted, padding: 12, fontSize: 12, lineHeight: 20 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: palette.line },
  rowMain: { flex: 1 },
  runTitle: { color: palette.text, fontSize: 12, fontWeight: "700" },
  meta: { color: palette.muted, fontSize: 10, marginTop: 4 },
  status: { color: palette.gold, fontSize: 11 },
  disclaimer: { color: palette.muted, fontSize: 10, lineHeight: 17, marginTop: 14 }
});
