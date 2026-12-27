import React, { useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, Alert, I18nManager } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore } from "../../packages/sdk/src/mobile-auth-client";
import { LiveVoiceOrb } from "./components/LiveVoiceOrb";
import { ThinkingAccordion } from "./components/ThinkingAccordion";

class SecureMobileStore implements MobileKeyValueStore {
  getItem(key: string) { return SecureStore.getItemAsync(key); }
  setItem(key: string, value: string) { return SecureStore.setItemAsync(key, value); }
  removeItem(key: string) { return SecureStore.deleteItemAsync(key); }
}

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
const auth = new MobileAuthClient({ role: "owner", storage: new SecureMobileStore() });
const colors = { bg: "#070A12", panel: "#111827", gold: "#D4AF37", text: "#F5F1E8", muted: "#AEB8C8", line: "#293449", red: "#FF7777", green: "#91D6A9" };
type Decision = "PENDING" | "APPROVED" | "REJECTED" | "MODIFIED" | "EXPIRED";
type Approval = { id: string; title: string; commit_sha: string; expires_at: string; status: Decision; };
const initialApprovals: Approval[] = [
  { id: "APR-701", title: "اعتماد رقعة عزل الجلسات", commit_sha: "a7d8c92f41a6e90b", expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(), status: "PENDING" },
  { id: "APR-702", title: "تحديث سياسة حماية القنوات", commit_sha: "b2e4a10c7d5f8831", expires_at: new Date(Date.now() - 60 * 1000).toISOString(), status: "PENDING" }
];
const employees = Array.from({ length: 23 }, (_, index) => ({ code: "EMP-" + String(index + 1).padStart(3, "0"), name: index === 22 ? "SEC-PATCHER" : "موظف متخصص " + (index + 1), status: index === 22 ? "BETA_STAGING" : "SANDBOX_MOCK" }));
export default function App() {
  const [tab, setTab] = useState<"director" | "approvals" | "security">("director");
  const [command, setCommand] = useState("");
  const [messages, setMessages] = useState(["مدير المالك التنفيذي جاهز. كل توزيع مهام هنا محاكاة ولا يطلق موظفين فعليين."]);
  const [approvals, setApprovals] = useState(initialApprovals);
  const [twoFactor, setTwoFactor] = useState("");
  const [stepUp, setStepUp] = useState(false);
  const [killActive, setKillActive] = useState(false);
  const [audit, setAudit] = useState<string[]>(["BOOT: Billing Kill-Lock=true; paidFallbackAllowed=false"]);
  const [patches] = useState([{ id: "SEC-001", title: "فحص عزل تخزين المستخدم والمالك", status: "SANDBOX_MOCK", finding: "لا توجد نتيجة فحص حية مرتبطة ببيئة إنتاج." }, { id: "SEC-002", title: "مراجعة صلاحية موافقات المالك", status: "BETA_STAGING", finding: "يلزم ربط ماسح الثغرات ومصدر النتائج." }]);
  const pendingCount = useMemo(() => approvals.filter((item) => item.status === "PENDING" && Date.parse(item.expires_at) > Date.now()).length, [approvals]);
  async function authenticateSandbox() {
    try { await auth.establishSandboxSession("owner-mobile-demo"); setAudit((items) => ["OWNER_SANDBOX_SESSION_ESTABLISHED", ...items]); Alert.alert("جلسة محاكاة", "تم إنشاء جلسة مالك محلية. هذا ليس تحققاً حقيقياً من هوية المالك."); }
    catch (error) { Alert.alert("تعذر", error instanceof Error ? error.message : "خطأ"); }
  }
  async function verifyStepUp() {
    try { await auth.establishSandboxSession("owner-mobile-demo"); await auth.verifyStepUp({ type: "totp", code: twoFactor }); setStepUp(true); setAudit((items) => ["STEP_UP_2FA_SANDBOX_VERIFIED", ...items]); }
    catch (error) { Alert.alert("فشل التحقق", error instanceof Error ? error.message : "تعذر التحقق"); }
  }
  async function sendCommand() {
    if (!command.trim()) return;
    setMessages((items) => [...items, "الأمر: " + command.trim(), "المدير التنفيذي: تم تحليل الأمر وتوزيعه تخيلياً على الموظف المناسب. لا يوجد تنفيذ خارجي في SANDBOX_MOCK."]);
    setAudit((items) => ["WORKFORCE_COMMAND_SIMULATED", ...items]); setCommand("");
  }
  async function decide(id: string, decision: "APPROVED" | "REJECTED" | "MODIFIED") {
    const target = approvals.find((item) => item.id === id);
    if (!target) return;
    if (!stepUp) { Alert.alert("Step-up مطلوب", "أكمل تحقق 2FA قبل أي قرار."); return; }
    if (Date.parse(target.expires_at) <= Date.now()) {
      setApprovals((items) => items.map((item) => item.id === id ? { ...item, status: "EXPIRED" } : item));
      setAudit((items) => ["APPROVAL_EXPIRED_REJECTED:" + id + ":" + target.commit_sha, ...items]);
      Alert.alert("انتهت الصلاحية", "تم رفض الاعتماد لأن expires_at انتهى.");
      return;
    }
    try {
      await auth.request("POST", "/api/v1/owner/approvals/decision", { approvalId: id, decision, commit_sha: target.commit_sha, expires_at: target.expires_at });
    } catch (error) { Alert.alert("رفض العملية", error instanceof Error ? error.message : "تعذر تنفيذ القرار."); return; }
    setApprovals((items) => items.map((item) => item.id === id ? { ...item, status: decision } : item));
    setAudit((items) => ["APPROVAL_DECISION_" + decision + ":" + id + ":" + target.commit_sha, ...items]);
  }
  async function triggerKillSwitch() {
    if (!stepUp) { Alert.alert("Step-up مطلوب", "أكمل تحقق 2FA قبل تفعيل Kill Switch."); return; }
    try { await auth.request("POST", "/api/v1/owner/kill-switch", { active: true, reason: "owner_mobile_emergency" }); }
    catch (error) { Alert.alert("تعذر تفعيل Kill Switch", error instanceof Error ? error.message : "تعذر تنفيذ الطلب."); return; }
    setKillActive(true);
    setAudit((items) => ["EMERGENCY_KILL_SWITCH_ACTIVATED:queues=paused;employees=stopped;status=SANDBOX_MOCK", ...items]);
    Alert.alert("Kill Switch — SANDBOX_MOCK", "تم تسجيل محاكاة إيقاف الطوابير والموظفين. لا يوجد اتصال بخدمات تشغيل حية.");
  }
  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
    <View style={styles.header}><Text style={styles.brand}>OQ VARENTO · OWNER</Text><Text style={styles.meta}>Owner Executive Director · SANDBOX_MOCK</Text></View>
    <View style={styles.securityBanner}><Text style={styles.bannerTitle}>Billing Kill-Lock: LOCKED</Text><Text style={styles.muted}>Paid fallback: BLOCKED · User/Owner realms منفصلان</Text><Text style={styles.muted}>Issuer: oq-owner-auth · Audience: oq-owner-apps</Text></View>
    <View style={styles.tabs}>{([{ id: "director", label: "المدير التنفيذي" }, { id: "approvals", label: "الموافقات (" + pendingCount + ")" }, { id: "security", label: "الأمن #23" }] as const).map((item) => <Pressable key={item.id} onPress={() => setTab(item.id)} style={[styles.tab, tab === item.id && styles.activeTab]}><Text style={{ color: tab === item.id ? colors.bg : colors.text, fontWeight: "800" }}>{item.label}</Text></Pressable>)}</View>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.panel}>
        <Text style={styles.heading}>التحقق بخطوتين للمالك</Text><TextInput value={twoFactor} onChangeText={setTwoFactor} placeholder="رمز 2FA / إثبات Step-up" placeholderTextColor="#778397" secureTextEntry style={styles.input} />
        <Pressable onPress={verifyStepUp} style={styles.button}><Text style={styles.buttonText}>تحقق Step-up (Sandbox)</Text></Pressable>
        <Pressable onPress={authenticateSandbox} style={styles.secondary}><Text style={styles.secondaryText}>إنشاء جلسة مالك تجريبية</Text></Pressable>
        <Text style={styles.muted}>حالة Step-up: {stepUp ? "SANDBOX_MOCK VERIFIED" : "LOCKED"} — في وضع LIVE يجب أن يتحقق الخادم من 2FA ولا تكفي قيمة محلية.</Text>
      </View>
      {tab === "director" && <View style={styles.panel}>
        <Text style={styles.heading}>Owner Executive Director</Text>
        <LiveVoiceOrb mode="SANDBOX" />
        <ThinkingAccordion steps={[
          { id: "request", label: "فهم طلب المالك", status: "completed", summary: "تم استلام الطلب في واجهة المحاكاة." },
          { id: "plan", label: "تجهيز خطة قابلة للمراجعة", status: "completed", summary: "لا يتم تشغيل أدوات أو مهام خارجية في وضع Sandbox." },
          { id: "approval", label: "مراجعة المالك قبل التنفيذ", status: "queued", summary: "أي إجراء مؤثر يحتاج موافقة منفصلة وصريحة." }
        ]} />
        {messages.map((item, index) => <Text key={index} style={styles.chat}>{item}</Text>)}
        <TextInput value={command} onChangeText={setCommand} placeholder="اكتب أمر الإدارة أو المهمة..." placeholderTextColor="#778397" style={styles.input} multiline />
        <Pressable style={styles.button} onPress={sendCommand}><Text style={styles.buttonText}>تحليل وتوزيع تجريبي</Text></Pressable>
        <Text style={styles.heading}>فريق العمل · 23 موظفاً</Text>
        {employees.map((employee) => <View key={employee.code} style={styles.row}><Text style={styles.itemTitle}>{employee.code} · {employee.name}</Text><Text style={styles.status}>{employee.status}</Text></View>)}
        <Pressable style={[styles.kill, killActive && styles.killActive]} onPress={triggerKillSwitch}><Text style={styles.killText}>{killActive ? "Kill Switch مفعّل (محاكاة)" : "إيقاف الطوابير والموظفين — طوارئ"}</Text></Pressable>
      </View>}
      {tab === "approvals" && <View style={styles.panel}>
        <Text style={styles.heading}>الموافقات — بيانات SANDBOX_MOCK</Text><Text style={styles.muted}>التحقق من توقيع الخادم الحقيقي: BETA_STAGING. المعروض هنا أمثلة مرتبطة بـ commit_sha وexpires_at وليست موافقات إنتاجية.</Text><Text style={styles.muted}>كل قرار مرتبط بـ commit_sha وexpires_at. لا يُقبل الاعتماد بعد انتهاء الصلاحية.</Text>
        {approvals.map((item) => <View key={item.id} style={styles.card}>
          <Text style={styles.itemTitle}>{item.id} · {item.title}</Text><Text style={styles.muted}>commit_sha: {item.commit_sha}</Text><Text style={styles.muted}>expires_at: {item.expires_at}</Text><Text style={styles.status}>الحالة: {item.status}</Text>
          <View style={styles.actions}><Pressable onPress={() => decide(item.id, "APPROVED")} style={styles.smallButton}><Text style={styles.buttonText}>Approve</Text></Pressable><Pressable onPress={() => decide(item.id, "REJECTED")} style={styles.smallSecondary}><Text style={styles.secondaryText}>Reject</Text></Pressable><Pressable onPress={() => decide(item.id, "MODIFIED")} style={styles.smallSecondary}><Text style={styles.secondaryText}>Modify</Text></Pressable></View>
        </View>)}
      </View>}
      {tab === "security" && <View style={styles.panel}>
        <Text style={styles.heading}>EMP-023-SEC-PATCHER</Text><Text style={styles.status}>BETA_STAGING · لا يملك صلاحية اعتماد أو دمج أو نشر</Text>
        {patches.map((item) => <View key={item.id} style={styles.card}><Text style={styles.itemTitle}>{item.id} · {item.title}</Text><Text style={styles.muted}>{item.finding}</Text><Text style={styles.status}>{item.status}</Text></View>)}
        <Text style={styles.muted}>الرقع تُعرض في Sandbox فقط. لا توجد كتابة على Production أو وصول إلى الأسرار.</Text>
      </View>}
      <View style={styles.panel}><Text style={styles.heading}>Audit Log</Text>{audit.map((entry, index) => <Text key={index} style={styles.audit}>{entry}</Text>)}</View>
      <Text style={styles.footer}>Owner storage namespace: oq:owner: · هذا التطبيق منفصل عن تطبيق المستخدم.</Text>
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: "rtl" },
  header: { padding: 16, borderBottomColor: colors.line, borderBottomWidth: 1 },
  brand: { color: colors.gold, fontSize: 20, fontWeight: "900" },
  meta: { color: colors.muted, marginTop: 5, fontSize: 12 },
  securityBanner: { backgroundColor: "#241D0B", borderColor: colors.gold, borderWidth: 1, borderRadius: 12, margin: 12, padding: 13 },
  bannerTitle: { color: colors.gold, fontWeight: "900" },
  muted: { color: colors.muted, lineHeight: 20, marginTop: 5, fontSize: 12 },
  tabs: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 8, gap: 4 },
  tab: { backgroundColor: colors.panel, borderRadius: 9, padding: 10 },
  activeTab: { backgroundColor: colors.gold },
  content: { padding: 13, paddingBottom: 36 },
  panel: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 15, padding: 14, marginBottom: 12 },
  heading: { color: colors.gold, fontWeight: "900", fontSize: 18, marginBottom: 9, marginTop: 5 },
  input: { backgroundColor: "#080D17", color: colors.text, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 11, marginTop: 8, textAlignVertical: "top" },
  button: { backgroundColor: colors.gold, borderRadius: 9, padding: 12, alignItems: "center", marginTop: 9 },
  buttonText: { color: colors.bg, fontWeight: "900" },
  secondary: { borderColor: colors.gold, borderWidth: 1, borderRadius: 9, padding: 11, alignItems: "center", marginTop: 8 },
  secondaryText: { color: colors.gold, fontWeight: "800" },
  chat: { backgroundColor: "#0B1220", color: colors.text, padding: 10, borderRadius: 9, marginBottom: 6 },
  row: { paddingVertical: 9, borderBottomColor: colors.line, borderBottomWidth: 1 },
  itemTitle: { color: colors.text, fontWeight: "800" },
  status: { color: colors.green, fontSize: 11, marginTop: 5 },
  kill: { backgroundColor: "#5B1118", borderColor: colors.red, borderWidth: 1, padding: 14, borderRadius: 10, marginTop: 16, alignItems: "center" },
  killActive: { backgroundColor: "#351018" },
  killText: { color: "#FFFFFF", fontWeight: "900" },
  card: { backgroundColor: "#0B1220", borderColor: colors.line, borderWidth: 1, borderRadius: 11, padding: 12, marginTop: 10 },
  actions: { flexDirection: "row", gap: 7, marginTop: 12, flexWrap: "wrap" },
  smallButton: { backgroundColor: colors.gold, padding: 9, borderRadius: 8 },
  smallSecondary: { borderColor: colors.gold, borderWidth: 1, padding: 9, borderRadius: 8 },
  audit: { color: "#BAC5D6", fontSize: 11, paddingVertical: 5, borderBottomColor: colors.line, borderBottomWidth: 1 },
  footer: { color: "#718096", textAlign: "center", fontSize: 11, marginTop: 10 }
});
