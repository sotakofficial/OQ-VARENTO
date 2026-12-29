import React, { useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, Alert, I18nManager, Image } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore } from "../../packages/sdk/src/mobile-auth-client";
import { OqVarentoChatPanel } from "./components/OqVarentoChatPanel";
import { UI_LANGUAGE_OPTIONS, resolveUiLocale, resolveLocaleDirection, translateShell, type UiLocalePreference } from "../../packages/agents/src/locale-policy";
import { OWNER_API, type OwnerP0GateStatus, type OwnerAuditLog } from "../../packages/sdk/src/api-contracts";
import { EMPLOYEE_REGISTRY } from "../../packages/agents/src/registry-23";
import { PROTECTION_ROLE_REGISTRY } from "../../packages/agents/src/protection-registry";

class SecureMobileStore implements MobileKeyValueStore {
  getItem(key: string) { return SecureStore.getItemAsync(key); }
  setItem(key: string, value: string) { return SecureStore.setItemAsync(key, value); }
  removeItem(key: string) { return SecureStore.deleteItemAsync(key); }
}

I18nManager.allowRTL(true);
const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
const ownerTransport = async (request: any) => {
  if (!API_BASE_URL) throw new Error("EXPO_PUBLIC_API_BASE_URL is not configured; owner API remains locked.");
  const response = await fetch(API_BASE_URL + request.path, { method: request.method, headers: { ...request.headers, Origin: API_BASE_URL }, ...(request.body === undefined ? {} : { body: request.body }) });
  let body: unknown = null;
  try { body = await response.json(); } catch { body = { error: "invalid_server_response" }; }
  return { status: response.status, body };
};
const auth = new MobileAuthClient({ role: "owner", storage: new SecureMobileStore(), ...(API_BASE_URL ? { transport: ownerTransport } : {}) });
const colors = { bg: "#070A12", panel: "#111827", gold: "#D4AF37", text: "#F5F1E8", muted: "#AEB8C8", line: "#293449", red: "#FF7777", green: "#91D6A9" };
type Decision = "PENDING" | "APPROVED" | "REJECTED" | "MODIFIED" | "EXPIRED";
type Approval = { id: string; title: string; commit_sha: string; expires_at: string; status: Decision };
const initialApprovals: Approval[] = [

];
const employees = EMPLOYEE_REGISTRY;
const employeeStatusLabel = (status: string) => status === "SANDBOX_MOCK"
  ? "HITL · Sandbox فقط"
  : status === "BETA_STAGING" ? "قيد الربط · Staging" : "HOLD · مقفول";

type AdminTab = "overview" | "agents" | "approvals" | "killswitch" | "audit";

export default function App() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [localePreference, setLocalePreference] = useState<UiLocalePreference>("auto");
  const locale = resolveUiLocale(localePreference, Intl.DateTimeFormat().resolvedOptions().locale);
  const direction = resolveLocaleDirection(locale);
  useEffect(() => { let active = true; SecureStore.getItemAsync("oq:owner:locale").then((saved) => { if (!active) return; const valid = saved === "auto" || UI_LANGUAGE_OPTIONS.some((item) => item.code === saved); setLocalePreference(valid ? saved as UiLocalePreference : "auto"); }).catch(() => { if (active) setLocalePreference("auto"); }); return () => { active = false; }; }, []);
  const changeLocale = (next: UiLocalePreference) => { setLocalePreference(next); void SecureStore.setItemAsync("oq:owner:locale", next).catch(() => {}); };
  const [approvals, setApprovals] = useState(initialApprovals);
  const [twoFactor, setTwoFactor] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [gateStatus, setGateStatus] = useState<OwnerP0GateStatus | null>(null);
  const [serverAudit, setServerAudit] = useState<OwnerAuditLog[]>([]);
  const [stepUp, setStepUp] = useState(false);
  const [governanceStatus, setGovernanceStatus] = useState("الحالة لم تُحدّث بعد.");
  const [platformKillActive, setPlatformKillActive] = useState(false);
  const [tenantAgentKillActive, setTenantAgentKillActive] = useState(false);
  const [audit, setAudit] = useState<string[]>(["BOOT: Billing Kill-Lock=true; paidFallbackAllowed=false"]);
  const [patches] = useState([
    { id: "SEC-001", title: "فحص عزل تخزين المستخدم والمالك", status: "SANDBOX_MOCK", finding: "لا توجد نتيجة فحص حية مرتبطة ببيئة إنتاج." },
    { id: "SEC-002", title: "مراجعة صلاحية موافقات المالك", status: "BETA_STAGING", finding: "يلزم ربط ماسح الثغرات ومصدر النتائج." }
  ]);
  const pendingCount = useMemo(() => approvals.filter((item) => item.status === "PENDING" && Date.parse(item.expires_at) > Date.now()).length, [approvals]);

  useEffect(() => {
    let active = true;
    auth.restoreSession().then((session) => { if (active) { setAuthenticated(!!session); setStepUp(!!session?.mfaVerified && !!session.stepUpVerifiedUntil && Date.parse(session.stepUpVerifiedUntil) > Date.now()); } }).catch(() => { if (active) { setAuthenticated(false); setStepUp(false); } });
    return () => { active = false; };
  }, []);

  async function loginOwner() {
    setAuthBusy(true);
    try { await auth.login(email, password); setAuthenticated(true); setPassword(""); setAudit((items) => ["OWNER_BEARER_JWT_AUTHENTICATED", ...items]); }
    catch (error) { Alert.alert("رفض تسجيل الدخول", error instanceof Error ? error.message : "تعذر تسجيل الدخول."); }
    finally { setAuthBusy(false); }
  }

  async function logoutOwner() {
    try { await auth.request("POST", OWNER_API.logout); }
    catch (error) { Alert.alert("تعذر إبطال الجلسة على الخادم", error instanceof Error ? error.message : "تم مسح الجلسة المحلية فقط."); }
    finally { await auth.clearSession(); setAuthenticated(false); setStepUp(false); setGateStatus(null); setServerAudit([]); }
  }

  async function refreshKillSwitchStatus() {
    try { const result = await auth.request<{ active: boolean; tenantAgentActive: boolean }>("GET", OWNER_API.killSwitch); if (result.status === "LIVE") { setPlatformKillActive(result.data.active); setTenantAgentKillActive(result.data.tenantAgentActive); } }
    catch (error) { Alert.alert("تعذر تحميل Kill Switch", error instanceof Error ? error.message : "تعذر تحميل الحالة."); }
  }

  async function refreshAuditLogs() {
    try { const result = await auth.request<{ auditLogs: OwnerAuditLog[] }>("GET", OWNER_API.auditLogs); if (result.status === "LIVE") setServerAudit(result.data.auditLogs || []); }
    catch (error) { Alert.alert("تعذر تحميل سجل التدقيق", error instanceof Error ? error.message : "تعذر تحميل السجل."); }
  }

  async function refreshGateStatus() {
    try { const result = await auth.request<OwnerP0GateStatus>("GET", OWNER_API.p0Gates); if (result.status === "LIVE") setGateStatus(result.data); }
    catch (error) { Alert.alert("تعذر تحميل البوابات", error instanceof Error ? error.message : "تعذر تحميل الحالة."); }
  }

  async function verifyStepUp() {
    try { await auth.verifyStepUp({ type: "totp", code: twoFactor }); setStepUp(true); setTwoFactor(""); setAudit((items) => ["SERVER_VERIFIED_OWNER_STEP_UP_2FA", ...items]); await refreshGateStatus(); await refreshAuditLogs(); await refreshKillSwitchStatus(); }
    catch (error) { setStepUp(false); Alert.alert("فشل التحقق", error instanceof Error ? error.message : "تعذر التحقق"); }
  }


  async function runGovernanceAction(path: string, method: "GET" | "POST") {
    try {
      if (twoFactor.trim()) await verifyStepUp();
      const result = await auth.request<any>(method, path, method === "POST" ? {} : undefined);
      const status = String(result.data?.status || "UNAVAILABLE");
      const message = status === "HOLD" ? "الاستعادة متوقفة للحفاظ على سلامة البيانات."
        : status === "UNAVAILABLE" ? "الخدمة غير متاحة حاليًا؛ لم يتم تغيير أي بيانات."
        : "تم استلام الحالة من الخادم.";
      setGovernanceStatus(message + " (" + status + ")");
      Alert.alert("حالة العملية", message + "\n" + status);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر الحصول على الحالة.";
      setGovernanceStatus("لم يتم تنفيذ أي تغيير. " + message);
      Alert.alert("لم تكتمل العملية", message);
    }
  }

  async function decide(id: string, decision: "APPROVED" | "REJECTED" | "MODIFIED") {
    const target = approvals.find((item) => item.id === id);
    if (!target) return;
    if (!stepUp) {
      Alert.alert("Step-up مطلوب", "أكمل تحقق 2FA قبل أي قرار.");
      return;
    }
    if (Date.parse(target.expires_at) <= Date.now()) {
      setApprovals((items) => items.map((item) => item.id === id ? { ...item, status: "EXPIRED" } : item));
      setAudit((items) => ["APPROVAL_EXPIRED_REJECTED:" + id + ":" + target.commit_sha, ...items]);
      Alert.alert("انتهت الصلاحية", "تم رفض الاعتماد لأن expires_at انتهى.");
      return;
    }
    try {
      await auth.request("POST", "/api/v1/owner/approvals/decision", { approvalId: id, decision, commit_sha: target.commit_sha, expires_at: target.expires_at });
    } catch (error) {
      Alert.alert("رفض العملية", error instanceof Error ? error.message : "تعذر تنفيذ القرار.");
      return;
    }
    setApprovals((items) => items.map((item) => item.id === id ? { ...item, status: decision } : item));
    setAudit((items) => ["APPROVAL_DECISION_" + decision + ":" + id + ":" + target.commit_sha, ...items]);
  }

  async function triggerKillSwitch(scope: "platform" | "agent" = "platform") {
    if (!stepUp) {
      Alert.alert("Step-up مطلوب", "أكمل تحقق 2FA قبل تفعيل Kill Switch.");
      return;
    }
    try {
      await auth.request("POST", "/api/v1/owner/kill-switch", { active: true, scope, reason: "owner_mobile_emergency" });
    } catch (error) {
      Alert.alert("تعذر تفعيل Kill Switch", error instanceof Error ? error.message : "تعذر تنفيذ الطلب.");
      return;
    }
    if (scope === "platform") setPlatformKillActive(true); else setTenantAgentKillActive(true);
    setAudit((items) => ["EMERGENCY_KILL_SWITCH_ACTIVATED:" + scope + ":LIVE", ...items]);
    await refreshAuditLogs();
    Alert.alert("Kill Switch — LIVE", scope === "platform" ? "تم تفعيل إيقاف المنصة على الخادم." : "تم إيقاف تشغيل وكلاء هذا الـ Tenant على الخادم.");
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: "overview", label: translateShell(locale, "overview") },
    { id: "agents", label: translateShell(locale, "agents") },
    { id: "approvals", label: translateShell(locale, "approvals") + " (" + pendingCount + ")" },
    { id: "killswitch", label: translateShell(locale, "killSwitch") },
    { id: "audit", label: translateShell(locale, "audit") }
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme === "dark" ? colors.bg : "#F3F5F9", direction }]}>
      <StatusBar barStyle={theme === "dark" ? "light-content" : "dark-content"} backgroundColor={theme === "dark" ? colors.bg : "#F3F5F9"} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="فتح الستارة" onPress={() => setDrawerOpen((open) => !open)} style={styles.logoButton}>
          <Image source={require("./assets/icon.png")} style={styles.logoImage} resizeMode="contain" />
        </Pressable>
        <Text numberOfLines={1} style={styles.brand}>{translateShell(locale, "ownerPanel")}</Text>
      </View>

      {drawerOpen && (
        <View style={styles.drawerLayer}>
          <Pressable accessibilityRole="button" accessibilityLabel="إغلاق الستارة" style={styles.drawerBackdrop} onPress={() => setDrawerOpen(false)} />
          <View style={styles.drawer}>
            <View style={styles.drawerTop}>
              <Text style={styles.drawerTitle}>{translateShell(locale, "ownerPanel")}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="إغلاق القائمة" onPress={() => setDrawerOpen(false)} style={styles.closeButton}><Text style={styles.secondaryText}>إغلاق ×</Text></Pressable>
            </View>
            <ScrollView style={styles.drawerScroll} contentContainerStyle={styles.drawerContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.drawerSection}>الحوكمة</Text>
              {tabs.map((item) => (
                <Pressable key={item.id} accessibilityRole="button" style={[styles.drawerItem, tab === item.id && styles.drawerItemActive]} onPress={() => { setTab(item.id); setDrawerOpen(false); }}>
                  <Text style={styles.drawerItemText}>{item.label}</Text>
                </Pressable>
              ))}
              <Text style={styles.drawerSection}>الاستعادة الآمنة</Text>
              <Pressable accessibilityRole="button" style={styles.drawerItem} onPress={() => Alert.alert("تأكيد الاستعادة", "سيطلب الخادم تحقق Step-up، وقد يرفض العملية إذا لم تتوفر نقطة استعادة موثقة.", [{ text: "إلغاء" }, { text: "متابعة", onPress: () => void runGovernanceAction(OWNER_API.rollbackCeo, "POST") }])}>
                <Text style={styles.drawerItemText}>استعادة المدير التنفيذي</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.drawerItem} onPress={() => Alert.alert("تأكيد استعادة المنصة", "سيطلب الخادم تحقق Step-up، ولن تتم الاستعادة دون مصدر معتمد.", [{ text: "إلغاء" }, { text: "متابعة", onPress: () => void runGovernanceAction(OWNER_API.rollbackPlatform, "POST") }])}>
                <Text style={styles.drawerItemText}>استعادة المنصة</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.drawerItem} onPress={() => void runGovernanceAction(OWNER_API.safetyCheckpoint, "GET")}><Text style={styles.drawerItemText}>تحديث حالة نقطة الأمان</Text></Pressable>
              <Text style={styles.muted}>{governanceStatus}</Text>
              <Text style={styles.drawerSection}>مساحة العمل</Text>
              <Pressable accessibilityRole="button" style={styles.drawerItem} onPress={() => { setTab("overview"); setDrawerOpen(false); }}>
                <Text style={styles.drawerItemText}>Canvas · مساحة العمل</Text>
              </Pressable>
              <Text style={styles.drawerSection}>{translateShell(locale, "appearance")}</Text>
              <Pressable accessibilityRole="button" style={styles.drawerItem} onPress={() => setTheme((value) => value === "dark" ? "light" : "dark")}>
                <Text style={styles.drawerItemText}>داكن / فاتح · {theme === "dark" ? "داكن" : "فاتح"}</Text>
              </Pressable>
              <Text style={styles.drawerSection}>{translateShell(locale, "language")}</Text>
              {UI_LANGUAGE_OPTIONS.map((item) => <Pressable key={item.code} accessibilityRole="button" style={[styles.drawerItem, localePreference === item.code && styles.languageItemActive]} onPress={() => changeLocale(item.code)}><Text style={styles.drawerItemText}>{item.nativeLabel}{localePreference === item.code ? " ✓" : ""}</Text></Pressable>)}
              <Text style={styles.muted}>{translateShell(locale, direction === "rtl" ? "rtl" : "ltr")}</Text>
              <Text style={styles.drawerHint}>Owner Executive Director · LIVE AUTH GATED</Text>
            </ScrollView>
          </View>
        </View>
      )}

      {!authenticated ? (<View style={[styles.panel, { margin: 12 }]}><Text style={styles.heading}>تسجيل دخول المالك — Bearer JWT</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="البريد الإلكتروني" placeholderTextColor="#778397" style={styles.input} /><TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="كلمة المرور" placeholderTextColor="#778397" style={styles.input} /><Pressable disabled={authBusy || !email.trim() || !password} onPress={loginOwner} style={[styles.button, authBusy && { opacity: 0.5 }]}><Text style={styles.buttonText}>{authBusy ? "جارٍ التحقق..." : "تسجيل الدخول عبر الخادم"}</Text></Pressable><Text style={styles.muted}>لا توجد جلسة محلية أو Sandbox. يلزم عنوان API صالح وإصدار JWT من خادم المالك.</Text></View>) : !stepUp ? (<View style={[styles.panel, { margin: 12 }]}><Text style={styles.heading}>التحقق الثنائي مطلوب قبل دخول لوحة المالك</Text><TextInput value={twoFactor} onChangeText={setTwoFactor} placeholder="رمز TOTP الحالي" placeholderTextColor="#778397" secureTextEntry style={styles.input} /><Pressable disabled={!twoFactor.trim()} onPress={verifyStepUp} style={styles.button}><Text style={styles.buttonText}>تحقق 2FA من الخادم</Text></Pressable><Pressable onPress={logoutOwner} style={styles.secondary}><Text style={styles.secondaryText}>إلغاء وتسجيل الخروج</Text></Pressable><Text style={styles.muted}>لن تظهر لوحة الإدارة أو أوامر CEO قبل إثبات 2FA صالح والتحقق منه على الخادم.</Text></View>) : (<ScrollView style={styles.mainScroll} contentContainerStyle={styles.content}>
        <View style={styles.panel}>
          <Text style={styles.heading}>Owner AI CEO · Step-up VERIFIED</Text>
          <Pressable onPress={refreshGateStatus} style={styles.secondary}><Text style={styles.secondaryText}>تحديث بوابات P0 الخمس</Text></Pressable>
          <Pressable onPress={refreshAuditLogs} style={styles.secondary}><Text style={styles.secondaryText}>تحديث سجل التدقيق من الخادم</Text></Pressable>
          <Pressable onPress={refreshKillSwitchStatus} style={styles.secondary}><Text style={styles.secondaryText}>تحديث حالة Kill Switch</Text></Pressable>
          {gateStatus?.gates.map((gate) => <Text key={gate.gate} style={styles.audit}>Gate {gate.gate} · {gate.name} · {gate.decision} · {gate.reason}</Text>)}
          <Pressable onPress={logoutOwner} style={styles.secondary}><Text style={styles.secondaryText}>تسجيل الخروج</Text></Pressable>
        </View>

        {tab === "overview" && (
          <View style={styles.panel}>
            <OqVarentoChatPanel auth={auth} ready={stepUp} />
            <Text style={styles.heading}>فريق العمل · 23 موظفاً</Text>
            {employees.map((employee) => (
              <View key={employee.code} style={styles.employeeCard}>
                <Text style={styles.itemTitle}>{employee.code} · {employee.name}</Text>
                <Text style={styles.muted}>{employee.specialty}</Text>
                <Text style={styles.status}>{employeeStatusLabel(employee.status)} · التحضير مفتوح؛ موافقة المالك للماليات والنشر الإنتاجي والتعاقد الملزم</Text>
                <Pressable style={[styles.actionSecondary, { opacity: 0.5 }]} disabled><Text style={styles.secondaryText}>تقييد / إيقاف النطاق · بانتظار ربط خادم</Text></Pressable>
              </View>
            ))}
            <Text style={styles.heading}>فرق الحماية المستقلة · 5 أدوار</Text>
            {PROTECTION_ROLE_REGISTRY.map((role) => (
              <View key={role.id} style={styles.employeeCard}>
                <Text style={styles.itemTitle}>{role.id} · {role.name}</Text>
                <Text style={styles.muted}>{role.responsibility}</Text>
                <Text style={styles.status}>{role.status === "BETA_STAGING" ? "قيد الربط" : role.status === "HITL" ? "HITL · موافقة بشرية" : "HOLD · متوقف بأمان"}</Text>
                <Text style={styles.muted}>{role.boundary}</Text>\n                <Pressable style={[styles.actionSecondary, { opacity: 0.5 }]} disabled><Text style={styles.secondaryText}>تقييد / إيقاف النطاق · HOLD</Text></Pressable>
              </View>
            ))}
            <Text style={styles.muted}>الحالة «مفعّل» لا تُعرض لأي وكيل قبل إثبات تشغيل حي واختبار قبول. هذه المصفوفة لا تمنح صلاحيات تنفيذ أو وصول للأسرار.</Text>
            <Text style={styles.muted}>إدارة Kill Switch محصورة في تبويب Gate 5 داخل الستارة، وتتطلب تحقق Step-up من الخادم.</Text>
          </View>
        )}

        {tab === "approvals" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>الموافقات</Text>
            <Text style={styles.muted}>لا توجد موافقات حقيقية محمّلة في هذه النسخة؛ لن تُعرض عناصر تجريبية أو تُرسل قرارات على بيانات وهمية.</Text>
            {approvals.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text style={styles.itemTitle}>{item.id} · {item.title}</Text>
                <Text style={styles.muted}>commit_sha: {item.commit_sha}</Text>
                <Text style={styles.muted}>expires_at: {item.expires_at}</Text>
                <Text style={styles.status}>الحالة: {item.status}</Text>
                <View style={styles.actions}>
                  <Pressable onPress={() => decide(item.id, "APPROVED")} style={styles.actionButton}><Text style={styles.buttonText}>Approve</Text></Pressable>
                  <Pressable onPress={() => decide(item.id, "REJECTED")} style={styles.actionSecondary}><Text style={styles.secondaryText}>Reject</Text></Pressable>
                  <Pressable onPress={() => decide(item.id, "MODIFIED")} style={styles.actionSecondary}><Text style={styles.secondaryText}>Modify</Text></Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === "overview" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>EMP-023-SEC-PATCHER</Text>
            <Text style={styles.status}>BETA_STAGING · لا يملك صلاحية اعتماد أو دمج أو نشر</Text>
            {patches.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text style={styles.itemTitle}>{item.id} · {item.title}</Text>
                <Text style={styles.muted}>{item.finding}</Text>
                <Text style={styles.status}>{item.status}</Text>
              </View>
            ))}
            <Text style={styles.muted}>الرقع تُعرض في Sandbox فقط. لا توجد كتابة على Production أو وصول إلى الأسرار.</Text>
          </View>
        )}

        {tab === "killswitch" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>Kill Switch · Gate 5</Text>
            <Text style={styles.muted}>يتطلب Step-up صالحًا. لا يُعرض نجاح العملية إلا بعد استجابة الخادم.</Text>
            <Pressable onPress={refreshKillSwitchStatus} style={styles.secondary}><Text style={styles.secondaryText}>تحديث الحالة من الخادم</Text></Pressable>
            <Text style={styles.status}>Platform: {platformKillActive ? "ACTIVE" : "INACTIVE"}</Text>
            <Pressable style={[styles.kill, platformKillActive && styles.killActive]} onPress={() => triggerKillSwitch("platform")}>
              <Text style={styles.killText}>{platformKillActive ? "Platform Kill Switch مفعّل" : "إيقاف المنصة بالكامل — طوارئ"}</Text>
            </Pressable>
            <Text style={styles.status}>Tenant agents: {tenantAgentKillActive ? "ACTIVE" : "INACTIVE"}</Text>
            <Pressable style={[styles.kill, tenantAgentKillActive && styles.killActive]} onPress={() => triggerKillSwitch("agent")}>
              <Text style={styles.killText}>{tenantAgentKillActive ? "Tenant Agent Kill Switch مفعّل" : "إيقاف وكلاء هذا الـ Tenant"}</Text>
            </Pressable>
            <Text style={styles.muted}>Project Kill Switch غير متاح حاليًا: لا يوجد حقل تحكم مستقل بالمشروع في المخطط الحالي، لذلك يرفضه الخادم بدل محاكاة الإيقاف.</Text>
          </View>
        )}
        {tab === "audit" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>Server Audit Log · Tenant scoped</Text>
            <Pressable onPress={refreshAuditLogs} style={styles.secondary}><Text style={styles.secondaryText}>تحديث سجل التدقيق</Text></Pressable>
            {serverAudit.map((entry) => <Text key={entry.id} style={styles.audit}>{entry.created_at} · {entry.event_type} · {entry.resource_type} · {entry.resource_id || "—"}</Text>)}
            {serverAudit.length === 0 && <Text style={styles.muted}>اضغط تحديث سجل التدقيق لقراءة الأحداث المحفوظة على الخادم.</Text>}
            <Text style={styles.muted}>واجهة الأحداث المحلية: {audit.length} حدثًا (ليست سجل التدقيق المعتمد).</Text>
          </View>
        )}
        <Text style={styles.footer}>Owner storage namespace: oq:owner: · هذا التطبيق منفصل عن تطبيق المستخدم.</Text>
      </ScrollView>)}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, direction: "rtl" },
  header: { minHeight: 54, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "flex-start", borderBottomColor: colors.line, borderBottomWidth: 1, gap: 12 },
  logoButton: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#111622", borderWidth: 1, borderColor: colors.gold },
  logoImage: { width: 34, height: 34 },
  languageItemActive: { borderColor: colors.gold, backgroundColor: "#241D0B" },
  drawerLayer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, justifyContent: "flex-start" },
  drawerBackdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.62)" },
  brand: { color: colors.gold, fontSize: 16, fontWeight: "900", flex: 1, textAlign: "center" },
  headerButton: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  headerButtonText: { color: colors.gold, fontSize: 20, fontWeight: "900" },
  drawer: { width: "88%", maxWidth: 360, height: "100%", maxHeight: "100%", padding: 16, backgroundColor: colors.panel, borderRightWidth: 1, borderColor: colors.gold, zIndex: 2, elevation: 24, overflow: "hidden" },
  drawerScroll: { flex: 1, minHeight: 0 },
  drawerContent: { paddingBottom: 18 },
  drawerSection: { color: colors.gold, fontWeight: "900", marginTop: 18, marginBottom: 5 },
  drawerItemActive: { borderColor: colors.gold, backgroundColor: "#211d12" },
  drawerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 7 },
  drawerTitle: { color: colors.gold, fontSize: 16, fontWeight: "900" },
  closeButton: { padding: 7 },
  drawerItem: { minHeight: 42, justifyContent: "center", paddingHorizontal: 10, marginTop: 6, backgroundColor: "#0B1220", borderWidth: 1, borderColor: colors.line, borderRadius: 9 },
  drawerItemText: { color: colors.text, fontWeight: "700" },
  drawerHint: { color: colors.muted, fontSize: 10, marginTop: 10 },
  securityBanner: { backgroundColor: "#241D0B", borderColor: colors.gold, borderWidth: 1, borderRadius: 12, marginHorizontal: 12, marginTop: 10, marginBottom: 8, padding: 11, width: "auto" },
  bannerTitle: { color: colors.gold, fontWeight: "900" },
  muted: { color: colors.muted, lineHeight: 19, marginTop: 5, fontSize: 11, flexShrink: 1 },
  tabs: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 7 },
  tab: { minHeight: 40, justifyContent: "center", paddingVertical: 9, paddingHorizontal: 13, borderRadius: 9, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  activeTab: { backgroundColor: colors.gold, borderColor: colors.gold },
  tabText: { color: colors.text, fontWeight: "800", includeFontPadding: false },
  activeTabText: { color: colors.bg },
  mainScroll: { flex: 1, minWidth: 0 },
  content: { width: "100%", padding: 12, paddingBottom: 30, alignItems: "stretch" },
  panel: { width: "100%", minWidth: 0, backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 13, marginBottom: 11, alignSelf: "stretch" },
  heading: { color: colors.gold, fontWeight: "900", fontSize: 17, marginBottom: 8, marginTop: 4 },
  input: { width: "100%", minWidth: 0, backgroundColor: "#080D17", color: colors.text, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 11, marginTop: 8, textAlignVertical: "top" },
  button: { width: "100%", minHeight: 44, backgroundColor: colors.gold, borderRadius: 9, padding: 11, alignItems: "center", justifyContent: "center", marginTop: 9 },
  buttonText: { color: colors.bg, fontWeight: "900" },
  secondary: { width: "100%", minHeight: 43, borderColor: colors.gold, borderWidth: 1, borderRadius: 9, padding: 10, alignItems: "center", justifyContent: "center", marginTop: 8 },
  secondaryText: { color: colors.gold, fontWeight: "800" },
  chat: { width: "100%", minWidth: 0, backgroundColor: "#0B1220", color: colors.text, padding: 11, borderRadius: 9, marginBottom: 7, lineHeight: 21 },
  employeeCard: { width: "100%", minWidth: 0, backgroundColor: "#0B1220", borderColor: colors.line, borderWidth: 1, borderRadius: 10, padding: 11, marginTop: 7 },
  itemTitle: { color: colors.text, fontWeight: "800", flexShrink: 1 },
  status: { color: colors.green, fontSize: 11, marginTop: 5 },
  kill: { width: "100%", backgroundColor: "#5B1118", borderColor: colors.red, borderWidth: 1, padding: 13, borderRadius: 10, marginTop: 14, alignItems: "center", justifyContent: "center" },
  killActive: { backgroundColor: "#351018" },
  killText: { color: "#FFFFFF", fontWeight: "900", textAlign: "center" },
  card: { width: "100%", minWidth: 0, backgroundColor: "#0B1220", borderColor: colors.line, borderWidth: 1, borderRadius: 11, padding: 12, marginTop: 9 },
  actions: { flexDirection: "row", gap: 7, marginTop: 12 },
  actionButton: { flex: 1, minHeight: 40, justifyContent: "center", alignItems: "center", backgroundColor: colors.gold, padding: 8, borderRadius: 8 },
  actionSecondary: { flex: 1, minHeight: 40, justifyContent: "center", alignItems: "center", borderColor: colors.gold, borderWidth: 1, padding: 8, borderRadius: 8 },
  audit: { color: "#BAC5D6", fontSize: 10, paddingVertical: 6, borderBottomColor: colors.line, borderBottomWidth: 1, flexShrink: 1 },
  footer: { color: "#718096", textAlign: "center", fontSize: 10, marginTop: 10, paddingHorizontal: 8 }
});
