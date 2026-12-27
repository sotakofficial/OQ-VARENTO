import React, { useEffect, useMemo, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, Alert, I18nManager, Platform } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore, createFetchTransport } from "../../packages/sdk/src/mobile-auth-client";
import { OWNER_API } from "../../packages/sdk/src/api-contracts";
import { OQ_DESIGN_TOKENS, OQ_FONT_STACK, OQ_NATIVE_FONT_FALLBACK } from "../../packages/sdk/src/design-tokens";
import { LiveVoiceOrb } from "./components/LiveVoiceOrb";
import { ThinkingAccordion } from "./components/ThinkingAccordion";
import { StaffRiskRadar } from "./components/StaffRiskRadar";
import { WorkspaceExecutionStage } from "./components/WorkspaceExecutionStage";
import { CapabilityToolManager } from "./components/CapabilityToolManager";
import { EMPLOYEE_REGISTRY } from "../../packages/agents/src/registry-23";
import { PROTECTION_TEAM_MATRIX } from "../../packages/security/src/protection-teams";
import { routeOwnerCommand } from "../../packages/agents/src/owner-command-router";
import { toSafeRiskEvent, toSafeWorkspaceRun, toSafeWorkspaceAssignment, type RawAuditEvent, type RawWorkspaceRun, type RawWorkspaceAssignment } from "../../packages/owner-assistant/src/control-plane-view-model";

class SecureMobileStore implements MobileKeyValueStore {
  getItem(key: string) { return SecureStore.getItemAsync(key); }
  setItem(key: string, value: string) { return SecureStore.setItemAsync(key, value); }
  removeItem(key: string) { return SecureStore.deleteItemAsync(key); }
}

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

declare const process: { env: { EXPO_PUBLIC_API_BASE_URL?: string } };
const API_BASE_URL = typeof process !== "undefined" ? process.env.EXPO_PUBLIC_API_BASE_URL || "" : "";
const apiConfig = (() => {
  if (!API_BASE_URL) return null;
  try {
    const transport = createFetchTransport(API_BASE_URL);
    return { transport, apiOrigin: new URL(API_BASE_URL).origin };
  } catch { return null; }
})();
const auth = new MobileAuthClient({
  role: "owner",
  storage: new SecureMobileStore(),
  ...(apiConfig ? { transport: apiConfig.transport, apiOrigin: apiConfig.apiOrigin } : {})
});
const uiFont = Platform.select({ web: OQ_FONT_STACK.arabic, default: OQ_NATIVE_FONT_FALLBACK });
const monoFont = Platform.select({ web: OQ_FONT_STACK.mono, default: "monospace" });
const colors = { bg: OQ_DESIGN_TOKENS.background, panel: OQ_DESIGN_TOKENS.surface, gold: OQ_DESIGN_TOKENS.gold, text: OQ_DESIGN_TOKENS.text, muted: OQ_DESIGN_TOKENS.muted, line: OQ_DESIGN_TOKENS.borderQuiet, red: OQ_DESIGN_TOKENS.danger, green: OQ_DESIGN_TOKENS.success };

type MainTab = "director" | "workspace" | "radar" | "controls";
type ControlTab = "capabilities" | "approvals" | "security";
type SourceState = "connected" | "sandbox_mock" | "missing_credential";
type Approval = { id: string; action_type: string; resource_type: string; resource_id: string | null; status: string; created_at: string; decided_at: string | null };
type OwnerOverview = { sourceState: "connected"; generatedAt: string; approvals: Approval[]; events: RawAuditEvent[]; runs: RawWorkspaceRun[]; assignments: RawWorkspaceAssignment[]; evidenceSha256State: "not_attached"; sideEffects: false };
type SecurityScan = { status: string; generatedAt: string; findings: Array<{ code: string; severity: string; count?: number; active?: number }> };
type KillState = { active: boolean; reason?: string; activatedAt?: string | null; updatedAt?: string };

export default function App() {
  const [tab, setTab] = useState<MainTab>("director");
  const [staffDrawerOpen, setStaffDrawerOpen] = useState(false);
  const [controlTab, setControlTab] = useState<ControlTab>("capabilities");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [sourceState, setSourceState] = useState<SourceState>("missing_credential");
  const [overview, setOverview] = useState<OwnerOverview | null>(null);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [securityScan, setSecurityScan] = useState<SecurityScan | null>(null);
  const [killState, setKillState] = useState<KillState | null>(null);
  const [twoFactor, setTwoFactor] = useState("");
  const [stepUpVerifiedUntil, setStepUpVerifiedUntil] = useState<string | null>(null);
  const [stepUpMessage, setStepUpMessage] = useState("");
  const [command, setCommand] = useState("");
  const [messages, setMessages] = useState([{ id: "welcome", role: "assistant", text: "أنا المدير التنفيذي. أقدر أناقش معك الخطط وأجهّز مقترحات، لكن تنفيذ الأدوات والمهام الخارجية يظل خلف موافقاتك وضوابط الأمان." }]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const safeEvents = useMemo(() => (overview?.events || []).map(toSafeRiskEvent).filter((item): item is NonNullable<typeof item> => item !== null), [overview]);
  const safeRuns = useMemo(() => (overview?.runs || []).map(toSafeWorkspaceRun).filter((item): item is NonNullable<typeof item> => item !== null), [overview]);
  const safeAssignments = useMemo(() => (overview?.assignments || []).map(toSafeWorkspaceAssignment).filter((item): item is NonNullable<typeof item> => item !== null), [overview]);
  const pendingCount = useMemo(() => approvals.filter((item) => item.status === "pending").length, [approvals]);
  const seenRiskEventIds = useRef(new Set<string>());
  useEffect(() => {
    if (sourceState !== "connected") return;
    const unseenCritical = safeEvents.filter((event) => event.severity === "critical" && !seenRiskEventIds.current.has(event.id));
    if (!unseenCritical.length) return;
    for (const event of unseenCritical) seenRiskEventIds.current.add(event.id);
    setMessages((items) => [...items, {
      id: "risk-alert-" + unseenCritical.map((event) => event.id).join("-"),
      role: "assistant",
      text: "تنبيه أمني جديد من سجل الخادم: " + unseenCritical.map((event) => event.eventType).join("، ") + ". تمت إحالته للمدير التنفيذي للمراجعة فقط؛ لم يحدث عزل أو إيقاف تلقائي."
    }]);
  }, [safeEvents, sourceState]);

  async function loadControlPlane() {
    if (!apiConfig) { setSourceState("missing_credential"); return; }
    setRefreshing(true);
    try {
      const result = await auth.request<OwnerOverview>("GET", OWNER_API.controlPlaneOverview);
      if (result.status !== "LIVE" || result.data?.sourceState !== "connected") throw new Error("OWNER_CONTROL_PLANE_NOT_VERIFIED");
      setOverview(result.data);
      setSourceState("connected");
      const [approvalResult, scanResult, killResult] = await Promise.allSettled([
        auth.request<{ approvals: Approval[] }>("GET", OWNER_API.approvals),
        auth.request<SecurityScan>("GET", OWNER_API.securityScan),
        auth.request<KillState>("GET", OWNER_API.killSwitch)
      ]);
      if (approvalResult.status === "fulfilled" && approvalResult.value.status === "LIVE") setApprovals(approvalResult.value.data.approvals || []);
      if (scanResult.status === "fulfilled" && scanResult.value.status === "LIVE") setSecurityScan(scanResult.value.data);
      if (killResult.status === "fulfilled" && killResult.value.status === "LIVE") setKillState(killResult.value.data);
    } catch {
      setSourceState("missing_credential");
      setOverview(null);
      setLoginError("تعذر التحقق من جلسة المالك أو من اتصال الخادم. لا توجد بيانات تشغيلية مؤكدة.");
    } finally { setRefreshing(false); }
  }

  useEffect(() => {
    let active = true;
    if (!apiConfig) { setSourceState("missing_credential"); return () => { active = false; }; }
    auth.restoreSession().then((session) => {
      if (!active) return;
      if (session) void loadControlPlane();
      else setSourceState("missing_credential");
    }).catch(() => { if (active) setSourceState("missing_credential"); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (sourceState !== "connected") return;
    const timer = setInterval(() => { void loadControlPlane(); }, 30000);
    return () => clearInterval(timer);
  }, [sourceState]);

  async function login() {
    setLoginError("");
    if (!apiConfig) { setLoginError("عنوان API غير مضبوط. يلزم EXPO_PUBLIC_API_BASE_URL عبر HTTPS قبل تسجيل الدخول."); return; }
    setLoginBusy(true);
    try {
      await auth.login(email, password);
      setPassword("");
      await loadControlPlane();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "تعذر تسجيل الدخول.");
      setSourceState("missing_credential");
    } finally { setLoginBusy(false); }
  }

  async function verifyStepUp() {
    setStepUpMessage("");
    try {
      await auth.verifyStepUp({ type: "totp", code: twoFactor });
      const session = await auth.restoreSession();
      setStepUpVerifiedUntil(session?.stepUpVerifiedUntil || null);
      setTwoFactor("");
      setStepUpMessage("تم التحقق من Step-up بواسطة الخادم. هذا لا يمنح موافقة 4-Eyes ولا يفتح أي إجراء مقفول.");
    } catch (error) {
      setStepUpVerifiedUntil(null);
      setStepUpMessage(error instanceof Error ? error.message : "رفض الخادم التحقق.");
    }
  }

  function sendCommand() {
    const value = command.trim();
    if (!value) return;
    const proposal = routeOwnerCommand(value);
    const assigned = proposal.employeeAssignments.map((item) => item.employeeAgentId + " · " + item.employeeName + " (" + item.employeeStatus + ")");
    const protection = proposal.independentProtectionActors.length ? "فرق الحماية المستقلة: " + proposal.independentProtectionActors.join("، ") + "." : "";
    const reply = "مقترح التوجيه: " + proposal.intent + ". الموظفون المقترحون: " + assigned.join("؛ ") + ". القدرات: " + proposal.capabilities.join("، ") + ". " + protection + " موافقة المالك: مطلوبة. 4-Eyes: " + (proposal.requiresFourEyes ? "مطلوبة" : "حسب السياسة") + ". يلزم ربط النطاق الثلاثي من الخادم قبل أي تنفيذ. الحالة: proposal_only — لم يبدأ تنفيذ ولم تتغير الصلاحيات.";
    setMessages((items) => [...items, { id: "owner-" + Date.now(), role: "owner", text: value }, { id: "reply-" + Date.now(), role: "assistant", text: reply }]);
    setCommand("");
  }

  const sourceLabel = sourceState === "connected" ? "connected" : sourceState === "sandbox_mock" ? "sandbox_mock" : "missing_credential";
  const tabs: { id: MainTab; label: string; icon: string }[] = [
    { id: "director", label: "المدير", icon: "✦" },
    { id: "workspace", label: "التنفيذ", icon: "▤" },
    { id: "radar", label: "الرادار", icon: "◎" },
    { id: "controls", label: "الضوابط", icon: "◇" }
  ];

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
    <View style={styles.header}>
      <View><Text style={styles.brand}>OQ VARENTO</Text><Text style={styles.meta}>مركز قيادة المالك</Text></View>
      <View style={styles.headerRight}><Text style={styles.modeBadge}>{sourceLabel}</Text>{sourceState === "connected" && <Pressable onPress={() => setStaffDrawerOpen(true)} style={styles.staffOpenButton}><Text style={styles.staffOpenText}>الفريق</Text></Pressable>}<Pressable onPress={() => setSettingsOpen(true)}><Text style={styles.settingsLink}>الإعدادات</Text></Pressable></View>
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {sourceState !== "connected" && <View style={styles.loginPanel}>
        <Text style={styles.heading}>تسجيل دخول المالك</Text>
        <Text style={styles.muted}>المصادقة الحقيقية مطلوبة لقراءة الرادار والموافقات وحالة Kill Switch. لا توجد جلسة Sandbox بديلة للإجراءات الحساسة.</Text>
        <TextInput value={email} onChangeText={setEmail} placeholder="البريد الإلكتروني" placeholderTextColor="#778397" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
        <TextInput value={password} onChangeText={setPassword} placeholder="كلمة المرور" placeholderTextColor="#778397" secureTextEntry style={styles.input} onSubmitEditing={login} />
        <Pressable style={styles.primaryButton} onPress={login} disabled={loginBusy}><Text style={styles.primaryText}>{loginBusy ? "جارٍ التحقق…" : "تسجيل الدخول الآمن"}</Text></Pressable>
        {loginError ? <Text style={styles.error}>{loginError}</Text> : null}
        {!apiConfig ? <Text style={styles.warning}>missing_credential · API HTTPS غير مضبوط في إعداد البناء.</Text> : null}
      </View>}

      {sourceState === "connected" && <>
        {tab === "director" && <View style={styles.panel}>
          <Text style={styles.heading}>المدير التنفيذي</Text>
          <Text style={styles.welcome}>نناقش، نخطط، ونراجع قبل التنفيذ.</Text>
          <Pressable style={styles.riskNotice} onPress={() => setTab("radar")}>
            <Text style={styles.riskNoticeText}>{safeEvents.filter((event) => event.severity === "critical" || event.severity === "high").length > 0
              ? "يوجد " + safeEvents.filter((event) => event.severity === "critical" || event.severity === "high").length + " حدث عالي/حرج في سجل الخادم — افتح الرادار للمراجعة."
              : "لا توجد أحداث عالية/حرجة في أحدث نافذة تدقيق من الخادم."}</Text>
          </Pressable>
          <ThinkingAccordion steps={[
            { id: "understand", label: "فهم طلب المالك", status: "completed", summary: "تُعرض الخلاصة فقط؛ لا تُكشف خطوات التفكير الداخلية." },
            { id: "plan", label: "خطة قابلة للمراجعة", status: "completed", summary: "تجهيز مقترح دون تشغيل أداة أو موظف." },
            { id: "approval", label: "بوابة الاعتماد", status: "queued", summary: "الأفعال الحساسة تتطلب تحقق الخادم ومراجعة 4-Eyes." }
          ]} />
          {messages.map((item) => <View key={item.id} style={[styles.messageBubble, item.role === "owner" && styles.ownerBubble]}><Text style={styles.chat}>{item.text}</Text></View>)}
        </View>}

        {tab === "workspace" && <View style={styles.panel}>
          <WorkspaceExecutionStage sourceState={sourceState} runs={safeRuns} assignments={safeAssignments} />
        </View>}

        {tab === "radar" && <View style={styles.panel}>
          <StaffRiskRadar sourceState={sourceState} events={safeEvents} />
        </View>}

        {tab === "controls" && <View style={styles.panel}>
          <Text style={styles.heading}>الضوابط والإدارة الحساسة</Text>
          <View style={styles.controlTabs}>
            {([{ id: "capabilities", label: "القدرات" }, { id: "approvals", label: "الموافقات" }, { id: "security", label: "الأمن" }] as const).map((item) =>
              <Pressable key={item.id} onPress={() => setControlTab(item.id)} style={[styles.controlTab, controlTab === item.id && styles.controlTabActive]}><Text style={[styles.controlTabText, controlTab === item.id && styles.controlTabTextActive]}>{item.label}</Text></Pressable>
            )}
          </View>
          {controlTab === "capabilities" && <CapabilityToolManager />}
          {controlTab === "approvals" && <>
            <Text style={styles.muted}>الموافقات المعروضة من الخادم فقط. قرارات الاعتماد غير مفعّلة هنا حتى يكتمل عرض بيانات التوقيع المقيّدة وتدفق 4-Eyes.</Text>
            <Text style={styles.meta}>موافقات معلقة: {pendingCount}</Text>
            {approvals.length === 0 ? <Text style={styles.empty}>لا توجد موافقات مسجلة في النطاق الحالي.</Text> : approvals.map((item) => <View key={item.id} style={styles.row}>
              <Text style={styles.itemTitle}>{item.action_type} · {item.resource_type}</Text>
              <Text style={styles.meta}>{item.id} · {item.status} · {item.created_at}</Text>
            </View>)}
          </>}
          {controlTab === "security" && <>
            <Text style={styles.itemTitle}>التحقق بخطوتين للمالك</Text>
            <TextInput value={twoFactor} onChangeText={setTwoFactor} placeholder="رمز TOTP" placeholderTextColor="#778397" secureTextEntry style={styles.input} keyboardType="number-pad" />
            <Pressable style={styles.secondaryButton} onPress={verifyStepUp}><Text style={styles.secondaryText}>تحقق Step-up عبر الخادم</Text></Pressable>
            {stepUpMessage ? <Text style={styles.muted}>{stepUpMessage}</Text> : null}
            {stepUpVerifiedUntil ? <Text style={styles.status}>Step-up صالح حتى {stepUpVerifiedUntil}</Text> : null}
            <View style={styles.separator} />
            <Text style={styles.itemTitle}>Kill Switch</Text>
            <Text style={styles.status}>{killState ? (killState.active ? "مفعّل حسب الخادم" : "غير مفعّل حسب الخادم") : "حالة الخادم غير متاحة"}</Text>
            {killState?.reason ? <Text style={styles.meta}>السبب: {killState.reason}</Text> : null}
            <Text style={styles.warning}>لا يوجد زر تفعيل/تحرير هنا: مسار Kill Switch الحالي لا يثبت مراجعة 4-Eyes مستقلة. أي تفعيل يتطلب مسار اعتماد منفصلًا.</Text>
            <View style={styles.separator} />
            <Text style={styles.itemTitle}>نتيجة فحص الأمن</Text>
            {securityScan?.findings?.map((finding) => <Text key={finding.code} style={styles.meta}>{finding.code} · {finding.severity}{finding.count !== undefined ? " · " + finding.count : ""}</Text>)}
            {!securityScan ? <Text style={styles.muted}>فحص الأمن الحي غير متاح في الاستجابة الحالية.</Text> : null}
            <Pressable style={styles.secondaryButton} onPress={() => void loadControlPlane()}><Text style={styles.secondaryText}>{refreshing ? "جارٍ التحديث…" : "تحديث الحالة من الخادم"}</Text></Pressable>
          </>}
        </View>}
      </>}
      <Text style={styles.footer}>تطبيق المالك مستقل عن تطبيق المستخدم. لا تُعرض أسرار أو Stack Traces أو بيانات خارج نطاق الحساب والمشروع والموظف.</Text>
    </ScrollView>

    {staffDrawerOpen && sourceState === "connected" && <View style={styles.drawerBackdrop}>
      <View style={styles.staffDrawer}>
        <View style={styles.staffDrawerHeader}>
          <View><Text style={styles.heading}>الموظفون وفرق الحماية</Text><Text style={styles.muted}>مساحة المالك فقط · registry-23.ts · EMP-023 مستقل</Text></View>
          <Pressable onPress={() => setStaffDrawerOpen(false)}><Text style={styles.staffClose}>إغلاق</Text></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text style={styles.drawerSectionTitle}>الموظفون · {EMPLOYEE_REGISTRY.length}</Text>
          {EMPLOYEE_REGISTRY.map((employee) => <View key={employee.code} style={styles.drawerCard}>
            <Text style={styles.itemTitle}>{employee.code} · {employee.name}</Text>
            <Text style={styles.muted}>{employee.specialty} · {employee.status}</Text>
            <Text style={styles.meta}>الأدوات: {employee.allowedTools.length ? employee.allowedTools.join("، ") : "Deny by default"}</Text>
          </View>)}
          <Text style={styles.drawerSectionTitle}>فرق الحماية المستقلة · {PROTECTION_TEAM_MATRIX.length}</Text>
          {PROTECTION_TEAM_MATRIX.map((team) => <View key={team.teamId} style={styles.drawerCard}>
            <Text style={styles.itemTitle}>{team.name}</Text>
            <Text style={styles.meta}>{team.teamId} · {team.actorId}</Text>
            <Text style={styles.muted}>{team.capabilities.join(" · ")}</Text>
          </View>)}
        </ScrollView>
      </View>
    </View>}
    {sourceState === "connected" && tab === "director" && <View style={styles.composer}>
      <TextInput value={command} onChangeText={setCommand} placeholder="اكتب توجيهًا للمدير التنفيذي..." placeholderTextColor="#778397" style={styles.composerInput} onSubmitEditing={sendCommand} returnKeyType="send" />
      <Pressable style={styles.sendButton} onPress={sendCommand}><Text style={styles.primaryText}>إرسال</Text></Pressable>
      <LiveVoiceOrb mode="SANDBOX" compact />
    </View>}

    <View style={styles.bottomNav}>{tabs.map((item) => <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.navItem}><Text style={[styles.navIcon, tab === item.id && styles.navActive]}>{item.icon}</Text><Text style={[styles.navLabel, tab === item.id && styles.navActive]}>{item.label}{item.id === "controls" && pendingCount > 0 ? " · " + pendingCount : ""}</Text></Pressable>)}</View>

    {settingsOpen && <View style={styles.sheetBackdrop}><View style={styles.sheet}>
      <View style={styles.sheetHeading}><Text style={styles.heading}>إعدادات التطبيق</Text><Pressable onPress={() => setSettingsOpen(false)}><Text style={styles.settingsLink}>إغلاق</Text></Pressable></View>
      <Text style={styles.muted}>المصدر: {sourceLabel}</Text>
      <Text style={styles.muted}>الاتصال الصوتي: SANDBOX_MOCK — لا يوجد مزود صوت حي متصل.</Text>
      <Text style={styles.muted}>Billing Kill-Lock=true · ALLOW_PAID_FALLBACK=false</Text>
      <Text style={styles.muted}>حالة المالك تُستعاد من SecureStore؛ لا يُحفظ رمز الدخول في AsyncStorage أو LocalStorage.</Text>
    </View></View>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: "rtl" },
  header: { paddingHorizontal: 20, paddingVertical: 14, borderBottomColor: colors.line, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: colors.text, fontSize: 19, fontWeight: "800", letterSpacing: 1, fontFamily: uiFont },
  meta: { color: colors.muted, marginTop: 5, fontSize: 11, fontFamily: monoFont },
  headerRight: { alignItems: "flex-end", gap: 7 },
  staffOpenButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  staffOpenText: { color: colors.gold, fontSize: 11, fontWeight: "700" },
  drawerBackdrop: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, zIndex: 30, backgroundColor: "rgba(0,0,0,0.72)", alignItems: "flex-start" },
  staffDrawer: { width: "92%", maxWidth: 520, height: "100%", backgroundColor: colors.bg, borderRightWidth: 1, borderRightColor: colors.line, padding: 16 },
  staffDrawerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  staffClose: { color: colors.gold, fontSize: 12, padding: 6 },
  drawerSectionTitle: { color: colors.gold, fontSize: 13, fontWeight: "800", marginTop: 16, marginBottom: 8 },
  drawerCard: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 8 },
  modeBadge: { color: colors.muted, fontSize: 9, fontFamily: monoFont },
  settingsLink: { color: colors.muted, fontSize: 11 },
  content: { padding: 18, paddingBottom: 24, flexGrow: 1 },
  panel: { padding: 8, marginBottom: 12 },
  loginPanel: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 },
  heading: { color: colors.text, fontWeight: "700", fontSize: 19, marginBottom: 10, fontFamily: uiFont },
  welcome: { color: colors.muted, fontSize: 12, marginBottom: 12, fontFamily: uiFont },
  riskNotice: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8, marginBottom: 10 },
  riskNoticeText: { color: colors.muted, fontSize: 10, lineHeight: 17, fontFamily: uiFont },
  muted: { color: colors.muted, lineHeight: 20, marginTop: 5, fontSize: 11, fontFamily: uiFont },
  input: { backgroundColor: "#080D17", color: colors.text, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 11, marginTop: 9, textAlign: "right", fontFamily: uiFont },
  primaryButton: { backgroundColor: colors.gold, borderRadius: 9, padding: 12, alignItems: "center", marginTop: 12 },
  primaryText: { color: colors.bg, fontWeight: "900", fontFamily: uiFont },
  secondaryButton: { borderColor: colors.line, borderWidth: 1, borderRadius: 9, padding: 10, alignItems: "center", marginTop: 10 },
  secondaryText: { color: colors.text, fontWeight: "700", fontSize: 11, fontFamily: uiFont },
  error: { color: colors.red, fontSize: 11, marginTop: 9 },
  warning: { color: "#E5C36A", fontSize: 11, lineHeight: 18, marginTop: 10 },
  status: { color: colors.green, fontSize: 11, marginTop: 7 },
  empty: { color: colors.muted, backgroundColor: "#0D1420", borderRadius: 10, padding: 12, fontSize: 11, marginTop: 9 },
  messageBubble: { alignSelf: "flex-start", maxWidth: "94%", backgroundColor: "#111827", borderRadius: 15, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 9 },
  ownerBubble: { alignSelf: "flex-end", backgroundColor: "#182131" },
  chat: { color: colors.text, lineHeight: 23, fontSize: 13, fontFamily: uiFont },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", marginTop: 10 },
  row: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 10 },
  itemTitle: { color: colors.text, fontSize: 12, fontWeight: "700", fontFamily: uiFont },
  separator: { borderTopWidth: 1, borderTopColor: colors.line, marginVertical: 14 },
  controlTabs: { flexDirection: "row", gap: 7, marginBottom: 14 },
  controlTab: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 9, alignItems: "center" },
  controlTabActive: { borderColor: colors.gold, backgroundColor: "#181A1B" },
  controlTabText: { color: colors.muted, fontSize: 10 },
  controlTabTextActive: { color: colors.gold, fontWeight: "800" },
  composer: { flexDirection: "row", alignItems: "center", gap: 7, marginHorizontal: 12, marginBottom: 7, padding: 6, borderRadius: 15, borderWidth: 1, borderColor: colors.line, backgroundColor: "#0D1420" },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 90, color: colors.text, paddingHorizontal: 10, textAlign: "right", fontFamily: uiFont },
  sendButton: { backgroundColor: colors.gold, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 11 },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9, paddingBottom: 7, backgroundColor: "#090E17" },
  navItem: { alignItems: "center", minWidth: 62, gap: 3 },
  navIcon: { color: "#778397", fontSize: 17 },
  navLabel: { color: "#778397", fontSize: 10 },
  navActive: { color: colors.gold },
  footer: { color: "#657184", fontSize: 10, textAlign: "center", marginTop: 18, lineHeight: 17 },
  sheetBackdrop: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "flex-end", zIndex: 10 },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, borderWidth: 1, borderColor: colors.line },
  sheetHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }
});
