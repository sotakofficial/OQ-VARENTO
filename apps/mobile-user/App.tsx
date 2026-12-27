import React, { useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView, ScrollView, View, Text, TextInput, Pressable, StyleSheet, StatusBar, I18nManager } from "react-native";
import { MobileAuthClient, type MobileKeyValueStore } from "../../packages/sdk/src/mobile-auth-client";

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
type Tab = "assistant" | "tasks" | "channels" | "notifications";
const palette = { bg: "#070A12", panel: "#111827", gold: "#D4AF37", text: "#F5F1E8", muted: "#AEB8C8", line: "#293449" };
const initialTasks = [{ id: "task-1", title: "مراجعة خطة المحتوى", status: "قيد التنفيذ" }, { id: "task-2", title: "تجهيز سكربت الفيديو القادم", status: "مجدولة" }, { id: "task-3", title: "مراجعة أداء القناة", status: "مكتملة" }];
export default function App() {
  const [tab, setTab] = useState<Tab>("assistant");
  const [message, setMessage] = useState("");
  const [conversation, setConversation] = useState(["أهلاً بك. أنا مديرك الشخصي داخل OQ VARENTO. وضع المحادثة والصوت الحي حالياً SANDBOX_MOCK."]);
  const [tasks] = useState(initialTasks);
  const [channel, setChannel] = useState("");
  const [notifications, setNotifications] = useState(["مرحباً بك في تطبيق OQ VARENTO.", "تذكير: راجع مهامك الشخصية."]);
  const [authStatus, setAuthStatus] = useState("SANDBOX_MOCK");
  const [voiceState, setVoiceState] = useState("متوقف");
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
  const tabs: { id: Tab; label: string }[] = [{ id: "assistant", label: "المدير" }, { id: "tasks", label: "المهام" }, { id: "channels", label: "القنوات" }, { id: "notifications", label: "الإشعارات" }];
  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content" backgroundColor={palette.bg} />
    <View style={styles.header}><Text style={styles.brand}>OQ VARENTO</Text><Text style={styles.headerMeta}>تطبيق المستخدم · {authStatus}</Text></View>
    <View style={styles.lock}><Text style={styles.lockTitle}>Billing Kill-Lock: LOCKED</Text><Text style={styles.muted}>كل مسارات الدفع والإيداع والاشتراك غير مفعّلة. لا يوجد Paid Fallback.</Text></View>
    <View style={styles.tabs}>{tabs.map((item) => <Pressable key={item.id} onPress={() => setTab(item.id)} style={[styles.tab, tab === item.id && styles.tabActive]}><Text style={[styles.tabText, tab === item.id && styles.tabTextActive]}>{item.label}</Text></Pressable>)}</View>
    <ScrollView contentContainerStyle={styles.content}>
      {tab === "assistant" && <View style={styles.panel}>
        <Text style={styles.heading}>المدير الشخصي</Text><Text style={styles.status}>المحادثة: SANDBOX_MOCK · الصوت الحي: SANDBOX_MOCK</Text>
        {conversation.map((line, index) => <Text key={index} style={styles.chat}>{line}</Text>)}
        <TextInput value={message} onChangeText={setMessage} placeholder="اكتب أمرك للمدير الشخصي..." placeholderTextColor="#7E899B" style={styles.input} multiline />
        <Pressable style={styles.button} onPress={sendMessage}><Text style={styles.buttonText}>إرسال للمحاكاة</Text></Pressable>
        <Pressable style={styles.secondary} onPress={() => setVoiceState(voiceState === "متوقف" ? "جلسة صوت تجريبية نشطة" : "متوقف")}><Text style={styles.secondaryText}>🎙 الصوت الحي: {voiceState}</Text></Pressable>
        <Text style={styles.muted}>الصوت هنا مؤشر واجهة تجريبي فقط؛ لا يتم فتح الميكروفون أو بث صوت فعلي.</Text>
      </View>}
      {tab === "tasks" && <View style={styles.panel}><Text style={styles.heading}>المهام الشخصية</Text><Text style={styles.status}>SANDBOX_MOCK</Text>{tasks.map((task) => <View key={task.id} style={styles.item}><Text style={styles.itemTitle}>{task.title}</Text><Text style={styles.muted}>{task.status}</Text></View>)}</View>}
      {tab === "channels" && <View style={styles.panel}><Text style={styles.heading}>فحص القنوات ورفع الريت</Text><Text style={styles.status}>إدخال البيانات: SANDBOX_MOCK · ربط المنصات: BETA_STAGING</Text><TextInput value={channel} onChangeText={setChannel} placeholder="رابط القناة أو اسمها" placeholderTextColor="#7E899B" style={styles.input} autoCapitalize="none" /><Text style={styles.muted}>{channelReport}</Text><View style={styles.item}><Text style={styles.itemTitle}>مولّد السكربت</Text><Text style={styles.muted}>اقتراح Hook ثم مشكلة وحل ودعوة للتفاعل — SANDBOX_MOCK</Text></View><View style={styles.item}><Text style={styles.itemTitle}>الكابشن والهاشتاج</Text><Text style={styles.muted}>مسودات قابلة للتعديل. وصف «رائج» لا يُعرض إلا بعد مصدر ترند موثوق؛ الاقتراحات الحالية غير متحققة.</Text></View><Pressable style={styles.button} onPress={() => setNotifications((items) => ["تم تجهيز مسودة سكربت وكابشن وهاشتاجات مقترحة — SANDBOX_MOCK", ...items])}><Text style={styles.buttonText}>تجهيز حزمة محتوى تجريبية</Text></Pressable></View>}
      {tab === "notifications" && <View style={styles.panel}><Text style={styles.heading}>الإشعارات</Text><Text style={styles.status}>user_tasks_channel · SANDBOX_MOCK</Text>{notifications.map((item, index) => <Text key={index} style={styles.item}>{item}</Text>)}<Pressable style={styles.secondary} onPress={addDemoNotification}><Text style={styles.secondaryText}>إضافة إشعار تجريبي</Text></Pressable><Text style={styles.muted}>تنبيهات المالك والموظف الأمني والموافقات لا تُرسل إلى هذا التطبيق.</Text></View>}
      <Text style={styles.footer}>مسار المستخدم مستقل: oq-user-auth / oq-user-apps · تخزين oq:user:</Text>
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg, direction: "rtl" },
  header: { paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: palette.line },
  brand: { color: palette.gold, fontSize: 22, fontWeight: "900", letterSpacing: 2 },
  headerMeta: { color: palette.muted, marginTop: 4, fontSize: 12 },
  lock: { margin: 14, padding: 13, backgroundColor: "#241D0B", borderColor: palette.gold, borderWidth: 1, borderRadius: 12 },
  lockTitle: { color: palette.gold, fontWeight: "900", fontSize: 14 },
  muted: { color: palette.muted, lineHeight: 21, marginTop: 6 },
  tabs: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 8, gap: 5 },
  tab: { paddingVertical: 11, paddingHorizontal: 12, borderRadius: 9, backgroundColor: palette.panel },
  tabActive: { backgroundColor: palette.gold },
  tabText: { color: palette.text, fontWeight: "700" },
  tabTextActive: { color: palette.bg },
  content: { padding: 14, paddingBottom: 36 },
  panel: { padding: 16, backgroundColor: palette.panel, borderRadius: 16, borderWidth: 1, borderColor: palette.line, marginBottom: 12 },
  heading: { color: palette.gold, fontSize: 20, fontWeight: "800", marginBottom: 8 },
  status: { color: "#A8D9B7", fontSize: 12, marginBottom: 12 },
  chat: { color: palette.text, backgroundColor: "#0B1220", borderRadius: 10, padding: 11, marginBottom: 8, lineHeight: 22 },
  input: { backgroundColor: "#080D17", color: palette.text, borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10, textAlignVertical: "top" },
  button: { backgroundColor: palette.gold, borderRadius: 10, padding: 13, alignItems: "center", marginTop: 12 },
  buttonText: { color: palette.bg, fontWeight: "900" },
  secondary: { borderWidth: 1, borderColor: palette.gold, borderRadius: 10, padding: 12, alignItems: "center", marginTop: 10 },
  secondaryText: { color: palette.gold, fontWeight: "700" },
  item: { backgroundColor: "#0B1220", borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 5, color: palette.text },
  itemTitle: { color: palette.text, fontWeight: "800" },
  footer: { color: "#718096", fontSize: 11, textAlign: "center", marginTop: 18 }
});
