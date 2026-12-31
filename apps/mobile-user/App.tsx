import React, { useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, I18nManager, Image } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore, type MobileTransport } from "../../packages/sdk/src/mobile-auth-client";
import { PushNotificationService } from "../../packages/sdk/src/push-notifications";
import { OqVarentoChatPanel } from "./components/OqVarentoChatPanel";
import { TopAdBanner, type TopAd } from "./components/TopAdBanner";
import { UI_LANGUAGE_OPTIONS, resolveUiLocale, resolveLocaleDirection, translateShell, type UiLocalePreference } from "../../packages/agents/src/locale-policy";

class SecureMobileStore implements MobileKeyValueStore {
  getItem(key: string) { return SecureStore.getItemAsync(key); }
  setItem(key: string, value: string) { return SecureStore.setItemAsync(key, value); }
  removeItem(key: string) { return SecureStore.deleteItemAsync(key); }
}

I18nManager.allowRTL(true);
const apiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || "https://oq-varento-staging.sotakofficial1.workers.dev").replace(/\/+$/, "");
const userTransport: MobileTransport | undefined = apiBaseUrl ? async (request) => {
  const response = await fetch(apiBaseUrl + request.path, {
    method: request.method,
    headers: request.headers,
    ...(request.body === undefined ? {} : { body: request.body }),
  });
  let body: unknown = null;
  try { body = await response.json(); } catch { body = { error: "invalid_server_response" }; }
  return { status: response.status, body };
} : undefined;
const auth = new MobileAuthClient({ role: "user", storage: new SecureMobileStore(), transport: userTransport, allowSandbox: false });
const push = new PushNotificationService();
// Ads stay disabled until an approved, non-billing source supplies active items.
const topAdsEnabled = process.env.EXPO_PUBLIC_TOP_ADS_ENABLED === "true";
const topAds: TopAd[] = [];
type Tab = "assistant" | "tasks" | "channels" | "notifications";
const palette = { bg: "#070A12", panel: "#111827", gold: "#D4AF37", text: "#F5F1E8", muted: "#AEB8C8", line: "#293449" };
const initialTasks = [
  { id: "task-1", title: "مراجعة خطة المحتوى", status: "قيد التنفيذ" },
  { id: "task-2", title: "تجهيز سكربت الفيديو القادم", status: "مجدولة" },
  { id: "task-3", title: "مراجعة أداء القناة", status: "مكتملة" }
];

export default function App() {
  const [tab, setTab] = useState<Tab>("assistant");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [localePreference, setLocalePreference] = useState<UiLocalePreference>("auto");
  const locale = resolveUiLocale(localePreference, Intl.DateTimeFormat().resolvedOptions().locale);
  const direction = resolveLocaleDirection(locale);
  useEffect(() => { let active = true; SecureStore.getItemAsync("oq:user:locale").then((saved) => { if (!active) return; const valid = saved === "auto" || UI_LANGUAGE_OPTIONS.some((item) => item.code === saved); setLocalePreference(valid ? saved as UiLocalePreference : "auto"); }).catch(() => { if (active) setLocalePreference("auto"); }); return () => { active = false; }; }, []);
  const changeLocale = (next: UiLocalePreference) => { setLocalePreference(next); void SecureStore.setItemAsync("oq:user:locale", next).catch(() => {}); };
  const [tasks] = useState(initialTasks);
  const [channel, setChannel] = useState("");
  const [notifications, setNotifications] = useState(["مرحباً بك في تطبيق OQ VARENTO.", "تذكير: راجع مهامك الشخصية."]);
  const [authStatus] = useState(apiBaseUrl ? "LIVE" : "LIVE_REQUIRED · API URL غير مضبوط");
  const channelReport = useMemo(() => channel.trim() ? "تم إعداد فحص محلي أولي للقناة. إدخال الرابط وحده لا يجلب إحصاءات حية؛ ربط OAuth ما زال BETA_STAGING." : "أدخل رابط القناة لبدء الفحص.", [channel]);

  async function addDemoNotification() {
    await push.sendUserTask(
      { role: "user", token: "sandbox-user-device", provider: "EXPO" },
      { title: "مهمة شخصية جديدة", body: "راجع مهامك داخل التطبيق", taskId: "TASK-DEMO" }
    );
    setNotifications((items) => ["إشعار مهمة شخصية جديد — SANDBOX_MOCK", ...items]);
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "assistant", label: translateShell(locale, "assistant") },
    { id: "tasks", label: translateShell(locale, "tasks") },
    { id: "channels", label: translateShell(locale, "channels") },
    { id: "notifications", label: translateShell(locale, "notifications") }
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme === "dark" ? "#070A12" : "#F3F5F9", direction }]}>
      <StatusBar barStyle="light-content" backgroundColor={palette.bg} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="فتح الستارة" onPress={() => setDrawerOpen((open) => !open)} style={styles.logoButton}>
          <Image source={require("./assets/icon.png")} style={styles.logoImage} resizeMode="contain" />
        </Pressable>
        <Text style={styles.brand}>OQ VARENTO AI</Text>
      </View>

      <TopAdBanner enabled={topAdsEnabled} ads={topAds} />

      {drawerOpen && (
        <View style={styles.drawerLayer}>
          <Pressable accessibilityRole="button" accessibilityLabel="إغلاق الستارة" style={styles.drawerBackdrop} onPress={() => setDrawerOpen(false)} />
          <View style={styles.drawer}>
            <View style={styles.drawerTop}>
              <Text style={styles.drawerTitle}>{translateShell(locale, "workspace")}</Text>
              <Pressable onPress={() => setDrawerOpen(false)} style={styles.closeButton}><Text style={styles.secondaryText}>إغلاق ×</Text></Pressable>
            </View>
            <Text style={styles.drawerSection}>{translateShell(locale, "navigation")}</Text>
            {tabs.map((item) => (
              <Pressable key={item.id} style={styles.drawerItem} onPress={() => { setTab(item.id); setDrawerOpen(false); }}>
                <Text style={styles.drawerItemText}>{item.label}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.drawerItem} onPress={() => setCanvasOpen((open) => !open)}>
              <Text style={styles.drawerItemText}>{canvasOpen ? "إخفاء Canvas" : "Canvas · مساحة العمل"}</Text>
            </Pressable>
            {canvasOpen && <Text style={styles.drawerEmpty}>Canvas: مساحة معاينة آمنة لمحتوى المحادثة. لا يتم تشغيل تعليمات أو شيفرات من الردود.</Text>}
            <Text style={styles.drawerSection}>الملكية والعلامة المائية</Text>
            <Text style={styles.drawerEmpty}>العلامة الإلزامية: OQ VARENTO · الخطة المجانية.</Text>
            <Pressable disabled style={[styles.drawerItem, styles.drawerItemDisabled]}>
              <Text style={styles.drawerItemText}>إزالة العلامة — مقفلة حتى تأكيد استحقاق مدفوع من الخادم</Text>
            </Pressable>
            <Text style={styles.drawerSection}>{translateShell(locale, "appearance")}</Text>
            <Pressable style={styles.drawerItem} onPress={() => setTheme((value) => value === "dark" ? "light" : "dark")}>
              <Text style={styles.drawerItemText}>داكن / فاتح · {theme === "dark" ? "داكن" : "فاتح"}</Text>
            </Pressable>
            <Text style={styles.drawerSection}>{translateShell(locale, "language")}</Text>
            {UI_LANGUAGE_OPTIONS.map((item) => <Pressable key={item.code} style={[styles.drawerItem, localePreference === item.code && styles.languageItemActive]} onPress={() => changeLocale(item.code)}><Text style={styles.drawerItemText}>{item.nativeLabel}{localePreference === item.code ? " ✓" : ""}</Text></Pressable>)}
            <Text style={styles.drawerEmpty}>{translateShell(locale, direction === "rtl" ? "rtl" : "ltr")}</Text>
            <Text style={styles.drawerEmpty}>جلسة المستخدم · {authStatus}</Text>
          </View>
        </View>
      )}

      <ScrollView style={styles.mainScroll} contentContainerStyle={styles.content}>
        {tab === "assistant" && (
          <View style={styles.panel}>
            <OqVarentoChatPanel auth={auth} roleLabel="المدير الشخصي" />
          </View>
        )}

        {tab === "tasks" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>المهام الشخصية</Text>
            <Text style={styles.status}>SANDBOX_MOCK</Text>
            {tasks.map((task) => (
              <View key={task.id} style={styles.item}>
                <Text style={styles.itemTitle}>{task.title}</Text>
                <Text style={styles.muted}>{task.status}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === "channels" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>فحص القنوات ورفع الريتش</Text>
            <Text style={styles.status}>إدخال البيانات: SANDBOX_MOCK · ربط المنصات: BETA_STAGING</Text>
            <TextInput value={channel} onChangeText={setChannel} placeholder="رابط القناة أو اسمها" placeholderTextColor="#7E899B" style={styles.input} autoCapitalize="none" />
            <Text style={styles.muted}>{channelReport}</Text>
            <View style={styles.item}><Text style={styles.itemTitle}>مولّد السكربت</Text><Text style={styles.muted}>Hook ثم مشكلة وحل ودعوة للتفاعل — SANDBOX_MOCK</Text></View>
            <View style={styles.item}><Text style={styles.itemTitle}>الكابشن والهاشتاج</Text><Text style={styles.muted}>مسودات قابلة للتعديل؛ الترندات غير مؤكدة دون مصدر موثوق.</Text></View>
            <Pressable style={styles.button} onPress={() => setNotifications((items) => ["تم تجهيز مسودة سكربت وكابشن وهاشتاجات — SANDBOX_MOCK", ...items])}>
              <Text style={styles.buttonText}>تجهيز حزمة محتوى تجريبية</Text>
            </Pressable>
          </View>
        )}

        {tab === "notifications" && (
          <View style={styles.panel}>
            <Text style={styles.heading}>الإشعارات</Text>
            <Text style={styles.status}>user_tasks_channel · SANDBOX_MOCK</Text>
            {notifications.map((item, index) => <Text key={index} style={styles.item}>{item}</Text>)}
            <Pressable style={styles.secondary} onPress={addDemoNotification}><Text style={styles.secondaryText}>إضافة إشعار تجريبي</Text></Pressable>
            <Text style={styles.muted}>تنبيهات المالك والموافقات لا تُرسل إلى هذا التطبيق.</Text>
          </View>
        )}
        <Text style={styles.footer}>مسار المستخدم مستقل: oq-user-auth / oq-user-apps · تخزين oq:user:</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg, direction: "rtl" },
  header: { minHeight: 54, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: palette.line, gap: 10 },
  brand: { color: palette.gold, fontSize: 18, fontWeight: "900", letterSpacing: 1, flex: 1, textAlign: "center" },
  headerButton: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: palette.panel, borderWidth: 1, borderColor: palette.line },
  headerButtonText: { color: palette.gold, fontSize: 20, fontWeight: "900" },
  drawerLayer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, justifyContent: "flex-start" },
  drawerBackdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.62)" },
  drawer: { width: "88%", maxWidth: 360, height: "100%", padding: 16, backgroundColor: palette.panel, borderRightWidth: 1, borderColor: palette.gold, zIndex: 2 },
  logoButton: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#111622", borderWidth: 1, borderColor: palette.gold },
  logoImage: { width: 34, height: 34 },
  languageItemActive: { borderColor: palette.gold, backgroundColor: "#241D0B" },
  drawerItem: { minHeight: 42, justifyContent: "center", paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, backgroundColor: "#0B1220", borderWidth: 1, borderColor: palette.line, marginTop: 6 },
  drawerItemText: { color: palette.text, fontSize: 13, fontWeight: "700" },
  drawerItemDisabled: { opacity: 0.5 },
  drawerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  drawerTitle: { color: palette.gold, fontSize: 16, fontWeight: "900" },
  closeButton: { padding: 7 },
  drawerSection: { color: palette.text, fontWeight: "800", marginTop: 13 },
  drawerEmpty: { color: palette.muted, fontSize: 12, marginTop: 5 },
  lock: { marginHorizontal: 12, marginTop: 10, marginBottom: 8, padding: 11, backgroundColor: "#241D0B", borderColor: palette.gold, borderWidth: 1, borderRadius: 12 },
  lockTitle: { color: palette.gold, fontWeight: "900", fontSize: 13 },
  muted: { color: palette.muted, lineHeight: 20, marginTop: 5, fontSize: 12 },
  tabs: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 7 },
  tab: { minHeight: 40, justifyContent: "center", paddingVertical: 9, paddingHorizontal: 14, borderRadius: 9, backgroundColor: palette.panel, borderWidth: 1, borderColor: palette.line },
  tabActive: { backgroundColor: palette.gold, borderColor: palette.gold },
  tabText: { color: palette.text, fontWeight: "700", includeFontPadding: false },
  tabTextActive: { color: palette.bg },
  mainScroll: { flex: 1, minWidth: 0 },
  content: { width: "100%", paddingHorizontal: 12, paddingTop: 12, paddingBottom: 30, alignItems: "stretch" },
  panel: { width: "100%", minWidth: 0, padding: 14, backgroundColor: palette.panel, borderRadius: 15, borderWidth: 1, borderColor: palette.line, marginBottom: 12, alignSelf: "stretch" },
  heading: { color: palette.gold, fontSize: 19, fontWeight: "800", marginBottom: 8 },
  status: { color: "#A8D9B7", fontSize: 11, marginBottom: 10 },
  chat: { width: "100%", minWidth: 0, color: palette.text, backgroundColor: "#0B1220", borderRadius: 10, padding: 11, marginBottom: 8, lineHeight: 22, overflow: "hidden" },
  input: { width: "100%", minWidth: 0, backgroundColor: "#080D17", color: palette.text, borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10, textAlignVertical: "top" },
  button: { minHeight: 46, width: "100%", backgroundColor: palette.gold, borderRadius: 10, padding: 13, alignItems: "center", justifyContent: "center", marginTop: 12 },
  buttonText: { color: palette.bg, fontWeight: "900" },
  secondary: { minHeight: 44, width: "100%", borderWidth: 1, borderColor: palette.gold, borderRadius: 10, padding: 11, alignItems: "center", justifyContent: "center", marginTop: 9 },
  secondaryText: { color: palette.gold, fontWeight: "700" },
  helper: { color: "#7E899B", fontSize: 10, marginTop: 6 },
  item: { width: "100%", minWidth: 0, backgroundColor: "#0B1220", borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 5 },
  itemTitle: { color: palette.text, fontWeight: "800", flexShrink: 1 },
  footer: { color: "#718096", fontSize: 10, textAlign: "center", marginTop: 16, paddingHorizontal: 8 }
});
