import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet } from "react-native";

type ChatMessage = { id: string; role: "user" | "ceo"; text: string };

export function OqVarentoChatPanel({ roleLabel = "Owner AI CEO" }: { roleLabel?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "init", role: "ceo", text: `جاهز للتنفيذ (${roleLabel}). اكتب الأمر أو المهمة.` },
  ]);
  const [input, setInput] = useState("");

  const sendMessage = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const messageId = Date.now().toString();
    setMessages((prev) => [
      ...prev,
      { id: messageId + "-u", role: "user", text: trimmed },
      { id: messageId + "-c", role: "ceo", text: "تم استلام الأمر وجارٍ تجهيز خطة التنفيذ." },
    ]);
    setInput("");
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>OQ Varento AI Chat</Text>
      <ScrollView style={styles.feed}>
        {messages.map((m) => (
          <View key={m.id} style={[styles.bubble, m.role === "user" ? styles.userBubble : styles.ceoBubble]}>
            <Text style={styles.text}>{m.text}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.row}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="اكتب أمرك للمدير التنفيذي..."
          placeholderTextColor="#8b8268"
          style={styles.input}
        />
        <TouchableOpacity onPress={sendMessage} style={styles.btn}>
          <Text style={styles.btnText}>إرسال</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.note}>واجهة MVP محلية؛ لم يتم إرسال الرسائل إلى خادم أو حفظها سحابياً.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 300, backgroundColor: "#0c0c0e", padding: 12, borderRadius: 12 },
  header: { color: "#d4af37", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  feed: { minHeight: 180, maxHeight: 320, marginBottom: 8 },
  bubble: { padding: 10, borderRadius: 10, marginBottom: 6 },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  ceoBubble: { backgroundColor: "#17181d", alignSelf: "flex-start" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 8 },
  input: { flex: 1, minWidth: 0, backgroundColor: "#17181d", color: "#fff", borderRadius: 8, paddingHorizontal: 10 },
  btn: { backgroundColor: "#d4af37", borderRadius: 8, justifyContent: "center", paddingHorizontal: 14 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  note: { color: "#8b8268", fontSize: 10, marginTop: 8 },
});
