import React, { useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, I18nManager, Platform } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore } from "../../packages/sdk/src/mobile-auth-client";
import { OQ_DESIGN_TOKENS, OQ_FONT_STACK, OQ_NATIVE_FONT_FALLBACK } from "../../packages/sdk/src/design-tokens";
import { PersonalProductionStudio } from "./components/PersonalProductionStudio";

class SecureMobileStore implements MobileKeyValueStore {
  getItem(key: string) { return SecureStore.getItemAsync(key); }
  setItem(key: string, value: string) { return SecureStore.setItemAsync(key, value); }
  removeItem(key: string) { return SecureStore.deleteItemAsync(key); }
}
import { PushNotificationService } from "../../packages/sdk/src/push-notifications";

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
const auth = new MobileAuthClient({ role: "user", storage: new SecureMobileStore() });
const push = new PushNotificationService();
type Tab = "assistant" | "tasks" | "channels" | "notifications" | "studio";
const uiFont = Platform.select({ web: OQ_FONT_STACK.arabic, default: OQ_NATIVE_FONT_FALLBACK });
const monoFont = Platform.select({ web: OQ_FONT_STACK.mono, default: "monospace" });
const palette = { bg: OQ_DESIGN_TOKENS.background, panel: OQ_DESIGN_TOKENS.surface, gold: OQ_DESIGN_TOKENS.gold, text: OQ_DESIGN_TOKENS.text, muted: OQ_DESIGN_TOKENS.muted, line: OQ_DESIGN_TOKENS.border };
const initialTasks = [{ id: "task-1", title: "مراجعة خطة المحتوى", status: "قيد التنفيذ" }, { id: "task-2", title: "تجهيز سكربت الفيديو القادم", status: "مجدولة" }, { id: "task-3", title: "مراجعة أداء القناة", status: "مكتملة" }];
export default function App() {
  const [tab, setTab] = useState<Tab>("assistant");
  const [message, setMessage] = useState("");
  const [conversation, setConversation] = useState(["أهلاً بك. أنا مديرك الشخصي داخل OQ VARENTO. وضع المحادثة والصوت الحي حالياً SANDBOX_MOCK."]);
  const [tasks] = useState(initialTasks);
  const [channel, setChannel] = useState("");
  const [notifications, setNotifications] = useState(["مرحباً بك في تطبيق OQ VARENTO.", "تذكير: راجع مهامك الشخصية."]);
  const [authStatus, setAuthStatus] = useState("SANDBOX_MOCK");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [thinkingOpen, setThinkingOpen] = useState(false);
  const channelReport = useMemo(() => channel.trim() ? "تم إعداد فحص محلي أولي للقناة. إدخال رابط القناة وحده لا يجلب إحصاءات حية؛ ربط OAuth ما زال BETA_STAGING." : "أدخل رابط القناة لبدء تجهيز الفحص.", [channel]);
  async function sendMessage() {
    if (!message.trim()) return;
    try {
      await auth.establishSandboxSession("mobile-user-demo");
      setAuthStatus("SANDBOX_MOCK");
      setConversation((items) => [...items, "أنت: " + message.trim(), "المدير الشخصي: استلمت طلبك. هذه استجابة محاكاة محلية، ولم يتم إرسال بياناتك إلى خادم."]);
      setMessage("");
    } catch { setConversation((items) => [...items, "تعذر إنشاء جلسة المحاكاة."]); }
  }
  async function addDemoNotification() {
    await push.sendUserTask({ role: "user", token: "sandbox-user-device", provider: "EXPO" }, { title: "مهمة شخصية جديدة", body: "راجع مهامك داخل التطبيق", taskId: "TASK-DEMO" });
    setNotifications((items) => ["إشعار مهمة شخصية جديد — SANDBOX_MOCK", ...items]);
  }
  const tabs: { id: Tab; label: string }[] = [{ id: "assistant", label: "المدير" }, { id: "tasks", label: "المهام" }, { id: "channels", label: "القنوات" }, { id: "studio", label: "الاستوديو" }, { id: "notifications", label: "التنبيهات" }];
  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content" backgroundColor={palette.bg} />
    <View style={styles.header}>
      <View><Text style={styles.brand}>OQ VARENTO</Text><Text style={styles.headerMeta}>مساحتك الشخصية</Text></View>
      <View style={styles.headerActions}><Text style={styles.modeBadge}>{authStatus}</Text><Pressable accessibilityRole="button" onPress={() => setSettingsOpen(true)} style={styles.settingsButton}><Text style={styles.settingsText}>الإعدادات</Text></Pressable></View>
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      {tab === "assistant" && <View style={styles.panel}>
        <Text style={styles.heading}>المدير الشخصي</Text>
        <Text style={styles.welcome}>كيف أقدر أساعدك النهارده؟</Text>
        {conversation.map((line, index) => <View key={index} style={[styles.messageBubble, index % 2 === 1 && styles.userBubble]}><Text style={styles.chat}>{line}</Text></View>)}
        <Pressable style={styles.thinkingAccordion} onPress={() => setThinkingOpen((value) => !value)}><Text style={styles.thinkingTitle}>تفاصيل المساعدة {thinkingOpen ? "−" : "+"}</Text>{thinkingOpen && <Text style={styles.muted}>خلاصة آمنة فقط؛ لا تُعرض خطوات التفكير الداخلية ولا يُدّعى اتصال خارجي في وضع المحاكاة.</Text>}</Pressable>
      </View>}
      {tab === "tasks" && <View style={styles.panel}><Text style={styles.heading}>المهام الشخصية</Text>{tasks.map((task) => <View key={task.id} style={styles.item}><Text style={styles.itemTitle}>{task.title}</Text><Text style={styles.muted}>{task.status}</Text></View>)}</View>}
      {tab === "channels" && <View style={styles.panel}><Text style={styles.heading}>فحص القنوات ورفع الريت</Text><TextInput value={channel} onChangeText={setChannel} placeholder="رابط القناة أو اسمها" placeholderTextColor="#7E899B" style={styles.input} autoCapitalize="none" /><Text style={styles.muted}>{channelReport}</Text><View style={styles.item}><Text style={styles.itemTitle}>مولّد السكربت</Text><Text style={styles.muted}>اقتراح Hook ثم مشكلة وحل ودعوة للتفاعل — SANDBOX_MOCK</Text></View><View style={styles.item}><Text style={styles.itemTitle}>الكابشن والهاشتاج</Text><Text style={styles.muted}>مسودات قابلة للتعديل. وصف «رائج» لا يُعرض إلا بعد مصدر ترند موثوق؛ الاقتراحات الحالية غير متحققة.</Text></View><Pressable style={styles.button} onPress={() => setNotifications((items) => ["تم تجهيز مسودة سكربت وكابشن وهاشتاجات مقترحة — SANDBOX_MOCK", ...items])}><Text style={styles.buttonText}>تجهيز حزمة محتوى تجريبية</Text></Pressable></View>}
      {tab === "notifications" && <View style={styles.panel}><Text style={styles.heading}>التنبيهات</Text>{notifications.map((item, index) => <Text key={index} style={styles.item}>{item}</Text>)}<Pressable style={styles.secondary} onPress={addDemoNotification}><Text style={styles.secondaryText}>إضافة إشعار تجريبي</Text></Pressable><Text style={styles.muted}>تنبيهات المالك والموظف الأمني والموافقات لا تُرسل إلى هذا التطبيق.</Text></View>}
      {tab === "studio" && <View style={styles.panel}><PersonalProductionStudio /></View>}
      <Text style={styles.footer}>مسار المستخدم مستقل ومحمي عن مساحة المالك.</Text>
    </ScrollView>
    {settingsOpen && <View style={styles.sheetBackdrop}><View style={styles.sheet}><View style={styles.sheetHeading}><Text style={styles.heading}>الإعدادات والخصوصية</Text><Pressable onPress={() => setSettingsOpen(false)}><Text style={styles.closeText}>إغلاق</Text></Pressable></View><Text style={styles.sheetTitle}>الفوترة</Text><Text style={styles.muted}>مقفلة حاليًا. الإيداع والاشتراكات والسحب غير مفعّلة، ولا يوجد انتقال تلقائي إلى نموذج مدفوع.</Text><Text style={styles.sheetTitle}>الخصوصية والذاكرة</Text><Text style={styles.muted}>إعدادات الخصوصية والذاكرة الفعلية تُدار عبر خدمات الحساب بعد ربطها. لا تحفظ هذه الشاشة بيانات ذاكرة حقيقية.</Text></View></View>}
    {tab === "assistant" && <View style={styles.composer}><TextInput value={message} onChangeText={setMessage} placeholder="اكتب رسالتك..." placeholderTextColor="#7E899B" style={styles.composerInput} onSubmitEditing={sendMessage} returnKeyType="send" /><Pressable accessibilityRole="button" style={styles.sendButton} onPress={sendMessage}><Text style={styles.buttonText}>إرسال</Text></Pressable></View>}
    <View style={styles.bottomNav}>{tabs.map((item) => <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.navItem}><Text style={[styles.navIcon, tab === item.id && styles.navActive]}>{{assistant:"✦",tasks:"✓",channels:"◉",notifications:"•",studio:"▤"}[item.id]}</Text><Text style={[styles.navLabel, tab === item.id && styles.navActive]}>{item.label === "التنبيهات" ? "تنبيهات" : item.label}</Text></Pressable>)}</View>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg, direction: "rtl" },
  header: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#1B2433", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: palette.text, fontSize: 19, fontWeight: "800", letterSpacing: 1, fontFamily: uiFont },
  headerMeta: { color: palette.muted, marginTop: 4, fontSize: 11 },
  headerActions: { alignItems: "flex-end", gap: 6 },
  modeBadge: { color: "#9CA8BA", fontSize: 9, fontFamily: monoFont },
  settingsButton: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: "#111827" },
  settingsText: { color: palette.muted, fontSize: 11 },
  lock: { margin: 14, padding: 13, backgroundColor: "#241D0B", borderColor: palette.gold, borderWidth: 1, borderRadius: 12 },
  lockTitle: { color: palette.gold, fontWeight: "900", fontSize: 14 },
  muted: { color: palette.muted, lineHeight: 21, marginTop: 6, fontFamily: uiFont },
  tabs: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 8, gap: 5 },
  tab: { paddingVertical: 11, paddingHorizontal: 12, borderRadius: 9, backgroundColor: palette.panel },
  tabActive: { backgroundColor: palette.gold },
  tabText: { color: palette.text, fontWeight: "700" },
  tabTextActive: { color: palette.bg },
  content: { padding: 18, paddingBottom: 24, flexGrow: 1 },
  panel: { padding: 8, backgroundColor: "transparent", marginBottom: 10 },
  heading: { color: palette.text, fontSize: 20, fontWeight: "700", marginBottom: 12, fontFamily: uiFont },
  welcome: { color: palette.muted, fontSize: 14, marginBottom: 16, fontFamily: uiFont },
  thinkingAccordion: { borderWidth: 1, borderColor: palette.line, borderRadius: 10, padding: 11, marginTop: 8, backgroundColor: "#0D1420" },
  thinkingTitle: { color: palette.muted, fontSize: 11, fontWeight: "700" },
  messageBubble: { alignSelf: "flex-start", maxWidth: "92%", backgroundColor: "#111827", borderRadius: 15, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 9 },
  userBubble: { alignSelf: "flex-end", backgroundColor: "#182131" },
  status: { color: "#A8D9B7", fontSize: 12, marginBottom: 12 },
  chat: { color: palette.text, lineHeight: 23, fontSize: 14, fontFamily: uiFont },
  input: { backgroundColor: "#080D17", color: palette.text, borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10, textAlignVertical: "top", fontFamily: uiFont },
  button: { backgroundColor: palette.gold, borderRadius: 10, padding: 13, alignItems: "center", marginTop: 12 },
  buttonText: { color: palette.bg, fontWeight: "900", fontFamily: uiFont },
  secondary: { borderWidth: 1, borderColor: palette.line, borderRadius: 10, padding: 12, alignItems: "center", marginTop: 10 },
  secondaryText: { color: palette.muted, fontWeight: "700" },
  item: { backgroundColor: "#0B1220", borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 5, color: palette.text },
  itemTitle: { color: palette.text, fontWeight: "800" },
  footer: { color: "#657184", fontSize: 10, textAlign: "center", marginTop: 18 },
  composer: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 14, marginBottom: 8, padding: 7, borderRadius: 16, borderWidth: 1, borderColor: palette.line, backgroundColor: "#0D1420" },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 92, color: palette.text, paddingHorizontal: 10, textAlign: "right", fontFamily: uiFont },
  sendButton: { backgroundColor: palette.gold, borderRadius: 11, paddingHorizontal: 15, paddingVertical: 11 },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", borderTopWidth: 1, borderTopColor: "#1B2433", paddingTop: 9, paddingBottom: 7, backgroundColor: "#090E17" },
  navItem: { alignItems: "center", minWidth: 62, gap: 3 },
  navIcon: { color: "#778397", fontSize: 17 },
  navLabel: { color: "#778397", fontSize: 10 },
  navActive: { color: palette.gold },
  sheetBackdrop: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "flex-end", zIndex: 10 },
  sheet: { backgroundColor: palette.panel, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, borderWidth: 1, borderColor: palette.line },
  sheetHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  closeText: { color: palette.gold, fontSize: 12 },
  sheetTitle: { color: palette.text, fontWeight: "700", marginTop: 14 }
});
