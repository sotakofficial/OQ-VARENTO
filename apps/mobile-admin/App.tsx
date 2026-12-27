import React, { useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, Alert, I18nManager, Platform } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore } from "../../packages/sdk/src/mobile-auth-client";
import { OQ_DESIGN_TOKENS, OQ_FONT_STACK, OQ_NATIVE_FONT_FALLBACK } from "../../packages/sdk/src/design-tokens";
import { LiveVoiceOrb } from "./components/LiveVoiceOrb";
import { ThinkingAccordion } from "./components/ThinkingAccordion";
import { EMPLOYEE_REGISTRY } from "../../packages/agents/src/registry-23";

class SecureMobileStore implements MobileKeyValueStore {
  getItem(key: string) { return SecureStore.getItemAsync(key); }
  setItem(key: string, value: string) { return SecureStore.setItemAsync(key, value); }
  removeItem(key: string) { return SecureStore.deleteItemAsync(key); }
}

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
const auth = new MobileAuthClient({ role: "owner", storage: new SecureMobileStore() });
const uiFont = Platform.select({ web: OQ_FONT_STACK.arabic, default: OQ_NATIVE_FONT_FALLBACK });
const monoFont = Platform.select({ web: OQ_FONT_STACK.mono, default: "monospace" });
const colors = { bg: OQ_DESIGN_TOKENS.background, panel: OQ_DESIGN_TOKENS.surface, gold: OQ_DESIGN_TOKENS.gold, text: OQ_DESIGN_TOKENS.text, muted: OQ_DESIGN_TOKENS.muted, line: OQ_DESIGN_TOKENS.border, red: OQ_DESIGN_TOKENS.danger, green: OQ_DESIGN_TOKENS.success };
type Decision = "PENDING" | "APPROVED" | "REJECTED" | "MODIFIED" | "EXPIRED";
type Approval = { id: string; title: string; commit_sha: string; expires_at: string; status: Decision; };
const initialApprovals: Approval[] = [
  { id: "APR-701", title: "اعتماد رقعة عزل الجلسات", commit_sha: "a7d8c92f41a6e90b", expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(), status: "PENDING" },
  { id: "APR-702", title: "تحديث سياسة حماية القنوات", commit_sha: "b2e4a10c7d5f8831", expires_at: new Date(Date.now() - 60 * 1000).toISOString(), status: "PENDING" }
];
const employees = EMPLOYEE_REGISTRY;
export default function App() {
  const [tab, setTab] = useState<"director" | "approvals" | "security">("director");
  const [command, setCommand] = useState("");
  const [messages, setMessages] = useState(["مدير المالك التنفيذي جاهز. كل توزيع مهام هنا محاكاة ولا يطلق موظفين فعليين."]);
  const [approvals, setApprovals] = useState(initialApprovals);
  const [twoFactor, setTwoFactor] = useState("");
  const [stepUp, setStepUp] = useState(false);
  const [killActive, setKillActive] = useState(false);
  const [employeesExpanded, setEmployeesExpanded] = useState(false);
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
    <View style={styles.header}><View><Text style={styles.brand}>OQ VARENTO</Text><Text style={styles.meta}>مساحة المالك التنفيذية</Text></View><Text style={styles.modeBadge}>SANDBOX_MOCK</Text></View>
    <ScrollView contentContainerStyle={styles.content}>
      {tab === "director" && <View style={styles.panel}>
        <Text style={styles.heading}>المدير التنفيذي</Text>
        <Text style={styles.welcome}>مساحة واحدة لتوجيه العمل ومراجعته.</Text>
        <ThinkingAccordion steps={[
          { id: "request", label: "فهم طلب المالك", status: "completed", summary: "تم استلام الطلب في واجهة المحاكاة." },
          { id: "plan", label: "تجهيز خطة قابلة للمراجعة", status: "completed", summary: "لا يتم تشغيل أدوات أو مهام خارجية في وضع Sandbox." },
          { id: "approval", label: "مراجعة المالك قبل التنفيذ", status: "queued", summary: "أي إجراء مؤثر يحتاج موافقة منفصلة وصريحة." }
        ]} />
        {messages.map((item, index) => <View key={index} style={[styles.messageBubble, index % 2 === 1 && styles.ownerBubble]}><Text style={styles.chat}>{item}</Text></View>)}
        
        <Pressable style={styles.employeeToggle} onPress={() => setEmployeesExpanded((value) => !value)}><Text style={styles.employeeToggleText}>فريق العمل · {employees.length} موظفًا</Text><Text style={styles.meta}>{employeesExpanded ? "إخفاء" : "عرض القائمة"}</Text></Pressable>
        {employeesExpanded && employees.map((employee) => <View key={employee.code} style={styles.row}><Text style={styles.itemTitle}>{employee.code} · {employee.name}</Text><Text style={styles.status}>{employee.status}</Text></View>)}
      </View>}
      {tab === "approvals" && <View style={styles.panel}>
        <Text style={styles.heading}>الموافقات</Text>
        <View style={styles.sensitivePanel}><Text style={styles.itemTitle}>التحقق بخطوتين للمالك</Text><TextInput value={twoFactor} onChangeText={setTwoFactor} placeholder="رمز 2FA / Step-up" placeholderTextColor="#778397" secureTextEntry style={styles.input} /><Pressable onPress={verifyStepUp} style={styles.secondary}><Text style={styles.secondaryText}>تحقق Step-up — Sandbox</Text></Pressable><Text style={styles.muted}>الحالة: {stepUp ? "SANDBOX_MOCK VERIFIED" : "LOCKED"} · التحقق المحلي لا يحل محل تحقق الخادم.</Text></View>
        <Text style={styles.muted}>المعروض بيانات محاكاة وليست موافقات إنتاجية.</Text><Text style={styles.muted}>التحقق من توقيع الخادم الحقيقي: BETA_STAGING. المعروض هنا أمثلة مرتبطة بـ commit_sha وexpires_at وليست موافقات إنتاجية.</Text><Text style={styles.muted}>كل قرار مرتبط بـ commit_sha وexpires_at. لا يُقبل الاعتماد بعد انتهاء الصلاحية.</Text>
        {approvals.map((item) => <View key={item.id} style={styles.card}>
          <Text style={styles.itemTitle}>{item.id} · {item.title}</Text><Text style={styles.muted}>commit_sha: {item.commit_sha}</Text><Text style={styles.muted}>expires_at: {item.expires_at}</Text><Text style={styles.status}>الحالة: {item.status}</Text>
          <View style={styles.actions}><Pressable onPress={() => decide(item.id, "APPROVED")} style={styles.smallButton}><Text style={styles.buttonText}>Approve</Text></Pressable><Pressable onPress={() => decide(item.id, "REJECTED")} style={styles.smallSecondary}><Text style={styles.secondaryText}>Reject</Text></Pressable><Pressable onPress={() => decide(item.id, "MODIFIED")} style={styles.smallSecondary}><Text style={styles.secondaryText}>Modify</Text></Pressable></View>
        </View>)}
      </View>}
      {tab === "security" && <View style={styles.panel}>
        <Text style={styles.heading}>الأمن والتحكم الحساس</Text>
        <View style={styles.sensitivePanel}><Text style={styles.itemTitle}>Step-up للمالك</Text><TextInput value={twoFactor} onChangeText={setTwoFactor} placeholder="رمز 2FA / Step-up" placeholderTextColor="#778397" secureTextEntry style={styles.input} /><Pressable onPress={verifyStepUp} style={styles.secondary}><Text style={styles.secondaryText}>تحقق Step-up — Sandbox</Text></Pressable><Text style={styles.muted}>الحالة: {stepUp ? "SANDBOX_MOCK VERIFIED" : "LOCKED"} · لا تنفذ الواجهة إجراءً حساسًا دون تحقق الخادم.</Text></View>
        <Text style={styles.heading}>EMP-023 · فريق الأمن</Text><Text style={styles.status}>BETA_STAGING · لا يملك صلاحية اعتماد أو دمج أو نشر</Text>
        {patches.map((item) => <View key={item.id} style={styles.card}><Text style={styles.itemTitle}>{item.id} · {item.title}</Text><Text style={styles.muted}>{item.finding}</Text><Text style={styles.status}>{item.status}</Text></View>)}
        <Text style={styles.muted}>الرقع تُعرض في Sandbox فقط. لا توجد كتابة على Production أو وصول إلى الأسرار.</Text>
        <Pressable style={[styles.kill, killActive && styles.killActive]} onPress={triggerKillSwitch}><Text style={styles.killText}>{killActive ? "Kill Switch — محاكاة مفعّلة" : "إجراء طوارئ: Kill Switch"}</Text></Pressable>
        <View style={styles.auditPanel}><Text style={styles.itemTitle}>سجل التدقيق</Text>{audit.map((entry, index) => <Text key={index} style={styles.audit}>{entry}</Text>)}</View>
      </View>}
      <Text style={styles.footer}>مساحة المالك مستقلة عن تطبيق المستخدم.</Text>
    </ScrollView>
    {tab === "director" && <View style={styles.composer}><TextInput value={command} onChangeText={setCommand} placeholder="اكتب توجيهًا للمدير التنفيذي..." placeholderTextColor="#778397" style={styles.composerInput} onSubmitEditing={sendCommand} returnKeyType="send" /><Pressable style={styles.sendButton} onPress={sendCommand}><Text style={styles.buttonText}>إرسال</Text></Pressable><LiveVoiceOrb mode="SANDBOX" compact /></View>}
    <View style={styles.bottomNav}>{([{id:"director",label:"المدير",icon:"✦"},{id:"approvals",label:"الموافقات",icon:"✓"},{id:"security",label:"الأمن",icon:"◇"}] as const).map((item) => <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.navItem}><Text style={[styles.navIcon,tab===item.id&&styles.navActive]}>{item.icon}</Text><Text style={[styles.navLabel,tab===item.id&&styles.navActive]}>{item.label}{item.id==="approvals"&&pendingCount>0?" · "+pendingCount:""}</Text></Pressable>)}</View>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: "rtl" },
  header: { paddingHorizontal: 20, paddingVertical: 14, borderBottomColor: "#1B2433", borderBottomWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: colors.text, fontSize: 19, fontWeight: "800", letterSpacing: 1, fontFamily: uiFont },
  modeBadge: { color: "#9CA8BA", fontSize: 9, fontFamily: monoFont },
  meta: { color: colors.muted, marginTop: 5, fontSize: 12 },
  securityBanner: { backgroundColor: "#241D0B", borderColor: colors.gold, borderWidth: 1, borderRadius: 12, margin: 12, padding: 13 },
  bannerTitle: { color: colors.gold, fontWeight: "900" },
  muted: { color: colors.muted, lineHeight: 20, marginTop: 5, fontSize: 12, fontFamily: uiFont },
  tabs: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 8, gap: 4 },
  tab: { backgroundColor: colors.panel, borderRadius: 9, padding: 10 },
  activeTab: { backgroundColor: colors.gold },
  content: { padding: 18, paddingBottom: 22, flexGrow: 1 },
  panel: { backgroundColor: "transparent", padding: 10, marginBottom: 8 },
  heading: { color: colors.text, fontWeight: "700", fontSize: 20, marginBottom: 12, marginTop: 5, fontFamily: uiFont },
  welcome: { color: colors.muted, fontSize: 13, marginBottom: 14, fontFamily: uiFont },
  employeeToggle: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 14, marginTop: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  employeeToggleText: { color: colors.text, fontWeight: "700" },
  sensitivePanel: { backgroundColor: "#0D1420", borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, marginVertical: 12 },
  auditPanel: { marginTop: 16, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  input: { backgroundColor: "#080D17", color: colors.text, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 11, marginTop: 8, textAlignVertical: "top", fontFamily: uiFont },
  button: { backgroundColor: colors.gold, borderRadius: 9, padding: 12, alignItems: "center", marginTop: 9 },
  buttonText: { color: colors.bg, fontWeight: "900", fontFamily: uiFont },
  secondary: { borderColor: colors.gold, borderWidth: 1, borderRadius: 9, padding: 11, alignItems: "center", marginTop: 8 },
  secondaryText: { color: colors.gold, fontWeight: "800" },
  messageBubble: { alignSelf: "flex-start", maxWidth: "92%", backgroundColor: "#111827", borderRadius: 15, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 9 },
  ownerBubble: { alignSelf: "flex-end", backgroundColor: "#182131" },
  chat: { color: colors.text, lineHeight: 23, fontSize: 14, fontFamily: uiFont },
  row: { paddingVertical: 9, borderBottomColor: colors.line, borderBottomWidth: 1 },
  itemTitle: { color: colors.text, fontWeight: "800", fontFamily: uiFont },
  status: { color: colors.green, fontSize: 11, marginTop: 5 },
  kill: { backgroundColor: "#5B1118", borderColor: colors.red, borderWidth: 1, padding: 14, borderRadius: 10, marginTop: 16, alignItems: "center" },
  killActive: { backgroundColor: "#351018" },
  killText: { color: "#FFFFFF", fontWeight: "900" },
  card: { backgroundColor: "#0B1220", borderColor: colors.line, borderWidth: 1, borderRadius: 11, padding: 12, marginTop: 10 },
  actions: { flexDirection: "row", gap: 7, marginTop: 12, flexWrap: "wrap" },
  smallButton: { backgroundColor: colors.gold, padding: 9, borderRadius: 8 },
  smallSecondary: { borderColor: colors.gold, borderWidth: 1, padding: 9, borderRadius: 8 },
  audit: { color: "#BAC5D6", fontSize: 11, fontFamily: monoFont, paddingVertical: 5, borderBottomColor: colors.line, borderBottomWidth: 1 },
  footer: { color: "#657184", textAlign: "center", fontSize: 10, marginTop: 12 },
  composer: { flexDirection: "row", alignItems: "center", gap: 7, marginHorizontal: 12, marginBottom: 7, padding: 6, borderRadius: 15, borderWidth: 1, borderColor: colors.line, backgroundColor: "#0D1420" },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 90, color: colors.text, paddingHorizontal: 10, textAlign: "right", fontFamily: uiFont },
  sendButton: { backgroundColor: colors.gold, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 11 },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", borderTopWidth: 1, borderTopColor: "#1B2433", paddingTop: 9, paddingBottom: 7, backgroundColor: "#090E17" },
  navItem: { alignItems: "center", minWidth: 70, gap: 3 },
  navIcon: { color: "#778397", fontSize: 17 },
  navLabel: { color: "#778397", fontSize: 10 },
  navActive: { color: colors.gold }
});
