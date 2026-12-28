import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { MobileAuthClient } from "../../../packages/sdk/src/mobile-auth-client";
import { OWNER_API, type OwnerCeoChatResponse } from "../../../packages/sdk/src/api-contracts";

type ChatMessage = { id: string; role: "user" | "system"; text: string };
export function OqVarentoChatPanel({ auth, ready }: { auth: MobileAuthClient; ready: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "init", role: "system", text: "واجهة استقبال أوامر Owner AI CEO. لا يتم عرض رد مولّد ما لم يصل من الخادم." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const sendMessage = async () => {
    const content = input.trim();
    if (!content || busy || !ready) return;
    setBusy(true);
    try {
      const result = await auth.request<OwnerCeoChatResponse>("POST", OWNER_API.ceoChat, { content });
      if (result.status !== "LIVE" || !result.data.accepted) throw new Error("لم يؤكد الخادم استلام الرسالة.");
      setMessages((prev) => [...prev, { id: result.data.messageId, role: "user", text: content }, { id: result.data.auditId, role: "system", text: "تم استلام الرسالة وتسجيلها في سجل التدقيق. لم يُنشئ هذا المسار ردًا من نموذج AI بعد." }]);
      setInput("");
    } catch (error) {
      setMessages((prev) => [...prev, { id: "err-" + Date.now(), role: "system", text: error instanceof Error ? error.message : "تعذر إرسال الأمر." }]);
    } finally { setBusy(false); }
  };
  return (
    <View style={styles.container}>
      <Text style={styles.header}>OQ VARENTO · Owner AI CEO</Text>
      <ScrollView style={styles.feed}>
        {messages.map((m) => <View key={m.id} style={[styles.bubble, m.role === "user" ? styles.userBubble : styles.systemBubble]}><Text style={styles.text}>{m.text}</Text></View>)}
      </ScrollView>
      <View style={styles.row}>
        <TextInput value={input} onChangeText={setInput} editable={ready && !busy} placeholder="اكتب أمرك للمدير التنفيذي..." placeholderTextColor="#8b8268" style={styles.input} multiline />
        <TouchableOpacity disabled={!ready || busy || !input.trim()} onPress={sendMessage} style={[styles.btn, (!ready || busy) && styles.disabled]}>{busy ? <ActivityIndicator color="#0c0c0e" /> : <Text style={styles.btnText}>إرسال</Text>}</TouchableOpacity>
      </View>
      <Text style={styles.note}>كل طلب يتطلب جلسة Bearer JWT صالحة وتحقق Step-up 2FA حديثًا على الخادم. لا يوجد Sandbox fallback.</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { minHeight: 300, backgroundColor: "#0c0c0e", padding: 12, borderRadius: 12 },
  header: { color: "#d4af37", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  feed: { minHeight: 180, maxHeight: 320, marginBottom: 8 },
  bubble: { padding: 10, borderRadius: 10, marginBottom: 6 },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  systemBubble: { backgroundColor: "#17181d", alignSelf: "stretch" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: { flex: 1, minWidth: 0, backgroundColor: "#17181d", color: "#fff", borderRadius: 8, paddingHorizontal: 10, minHeight: 42 },
  btn: { backgroundColor: "#d4af37", borderRadius: 8, justifyContent: "center", alignItems: "center", paddingHorizontal: 14, minHeight: 42 },
  disabled: { opacity: 0.45 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  note: { color: "#8b8268", fontSize: 10, marginTop: 8 },
});
