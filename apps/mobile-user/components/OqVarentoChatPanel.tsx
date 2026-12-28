import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import type { MobileAuthClient } from "../../../packages/sdk/src/mobile-auth-client";
import type { ConversationMessage } from "../../../packages/sdk/src/api-contracts";

type ChatMessage = { id: string; role: "user" | "assistant" | "system"; text: string };

export function OqVarentoChatPanel({ auth, roleLabel = "المدير الشخصي" }: { auth: MobileAuthClient; roleLabel?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const mapMessages = (items: ConversationMessage[]) => items.map((item) => ({
    id: item.id,
    role: item.role,
    text: item.content_text,
  }));

  useEffect(() => {
    let active = true;
    const restore = async () => {
      setLoading(true);
      setError("");
      try {
        const listed = await auth.listConversations();
        let id = listed.data.conversations[0]?.id;
        if (!id) id = (await auth.createConversation("محادثة المدير الشخصي")).data.id;
        const restored = await auth.getConversationMessages(id);
        if (active) {
          setConversationId(id);
          setMessages(mapMessages(restored.data.messages));
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "تعذر استعادة المحادثة.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();
    return () => { active = false; };
  }, [auth]);

  const sendMessage = async () => {
    const content = input.trim();
    if (!content || sending) return;
    setSending(true);
    setError("");
    try {
      let id = conversationId;
      if (!id) id = (await auth.createConversation("محادثة المدير الشخصي")).data.id;
      await auth.sendConversationMessage(id, content);
      const restored = await auth.getConversationMessages(id);
      setConversationId(id);
      setMessages(mapMessages(restored.data.messages));
      setInput("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إرسال الرسالة.");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>OQ VARENTO · {roleLabel}</Text>
      <ScrollView style={styles.feed}>
        {loading ? <ActivityIndicator color="#d4af37" /> : messages.length === 0
          ? <Text style={styles.note}>ابدأ محادثة جديدة. ستُحفظ الرسائل في حسابك بعد نجاح الاتصال.</Text>
          : messages.map((message) => (
            <View key={message.id} style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}>
              <Text style={styles.text}>{message.text}</Text>
            </View>
          ))}
      </ScrollView>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <View style={styles.row}>
        <TextInput
          value={input}
          onChangeText={setInput}
          editable={!loading && !sending}
          placeholder="اكتب رسالتك..."
          placeholderTextColor="#8b8268"
          style={styles.input}
          multiline
        />
        <TouchableOpacity disabled={loading || sending || !input.trim()} onPress={sendMessage} style={styles.btn}>
          <Text style={styles.btnText}>{sending ? "..." : "إرسال"}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.note}>المحادثة محفوظة على الخادم ومحمية برمز Bearer JWT؛ لا يوجد تحويل تلقائي إلى Sandbox.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 300, backgroundColor: "#0c0c0e", padding: 12, borderRadius: 12 },
  header: { color: "#d4af37", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  feed: { minHeight: 180, maxHeight: 320, marginBottom: 8 },
  bubble: { padding: 10, borderRadius: 10, marginBottom: 6, maxWidth: "92%" },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  assistantBubble: { backgroundColor: "#17181d", alignSelf: "flex-start" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 8 },
  input: { flex: 1, minWidth: 0, backgroundColor: "#17181d", color: "#fff", borderRadius: 8, paddingHorizontal: 10, maxHeight: 110 },
  btn: { backgroundColor: "#d4af37", borderRadius: 8, justifyContent: "center", paddingHorizontal: 14 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  note: { color: "#8b8268", fontSize: 10, marginTop: 8 },
  error: { color: "#ff8585", fontSize: 11, marginVertical: 6 },
});
