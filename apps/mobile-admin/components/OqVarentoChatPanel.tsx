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
      setMessages((prev) => [...prev, { id: result.data.messageId, role: "user", text: content }, { id: result.data.auditId, role: "system", text: result.data.assistantReply }]);
      setInput("");
    } catch (error) {
      setMessages((prev) => [...prev, { id: "err-" + Date.now(), role: "system", text: error instanceof Error ? error.message : "تعذر إرسال الأمر." }]);
    } finally { setBusy(false); }
  };
  return (
    <View style={styles.container}>
      <Text style={styles.header}>OQ VARENTO AI Chat</Text><Text style={styles.subheader}>المدير التنفيذي · صلاحيات المالك فقط</Text>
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
  container: { minHeight: 420, backgroundColor: "#101010", padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "#302817", width: "100%", minWidth: 0 },
  header: { color: "#D4AF37", fontSize: 18, fontWeight: "800", marginBottom: 3 },
  subheader: { color: "#9D9688", fontSize: 11, marginBottom: 12 },
  feed: { minHeight: 200, maxHeight: 360, marginBottom: 8, flexGrow: 1 },
  bubble: { padding: 10, borderRadius: 10, marginBottom: 6 },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  systemBubble: { backgroundColor: "#17181d", alignSelf: "stretch" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 8, alignItems: "flex-end", flexWrap: "wrap" },
  input: { flex: 1, minWidth: 0, backgroundColor: "#171717", color: "#F3EFE6", borderRadius: 9, paddingHorizontal: 12, minHeight: 46, maxHeight: 120 },
  btn: { backgroundColor: "#D4AF37", borderRadius: 9, justifyContent: "center", alignItems: "center", paddingHorizontal: 16, minWidth: 76, minHeight: 46 },
  disabled: { opacity: 0.45 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  note: { color: "#9D9688", fontSize: 10, lineHeight: 16, marginTop: 10 },
});
