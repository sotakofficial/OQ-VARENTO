import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import type { MobileAuthClient } from "../../../packages/sdk/src/mobile-auth-client";
import type { ConversationMessage, ConversationRecord } from "../../../packages/sdk/src/api-contracts";

type ChatMessage = { id: string; role: "user" | "assistant" | "system"; text: string };

export function OqVarentoChatPanel({ auth, roleLabel = "المدير الشخصي" }: { auth: MobileAuthClient; roleLabel?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [input, setInput] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const mapMessages = (items: ConversationMessage[]) => items.map((item) => ({
    id: item.id,
    role: item.role,
    text: item.content_text,
  }));

  const restoreHistory = async () => {
    const listed = await auth.listConversations();
    let available = listed.data.conversations;
    let id = available[0]?.id;
    if (!id) {
      const created = await auth.createConversation("محادثة المدير الشخصي");
      id = created.data.id;
      available = [created.data, ...available];
    }
    const restored = await auth.getConversationMessages(id);
    setConversations(available);
    setConversationId(id);
    setMessages(mapMessages(restored.data.messages));
  };

  const openConversation = async (id: string) => {
    if (sending || id === conversationId) return;
    setLoading(true);
    setError("");
    try {
      const restored = await auth.getConversationMessages(id);
      setConversationId(id);
      setMessages(mapMessages(restored.data.messages));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر فتح موضوع النقاش.");
    } finally {
      setLoading(false);
    }
  };

  const startConversation = async () => {
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const created = await auth.createConversation("محادثة جديدة");
      setConversations((items) => [created.data, ...items.filter((item) => item.id !== created.data.id)]);
      setConversationId(created.data.id);
      setMessages([]);
      setInput("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء محادثة جديدة.");
    } finally {
      setSending(false);
    }
  };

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
          setConversations(listed.data.conversations.length ? listed.data.conversations : [{ id, title: "محادثة المدير الشخصي", status: "active", created_at: new Date().toISOString() }]);
          setConversationId(id);
          setMessages(mapMessages(restored.data.messages));
        }
      } catch (cause) {
        if (active) {
          const code = (cause as { code?: string })?.code;
          if (code === "AUTH_REQUIRED") setNeedsLogin(true);
          else setError(cause instanceof Error ? cause.message : "تعذر استعادة المحادثة.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void restore();
    return () => { active = false; };
  }, [auth]);

  const signIn = async () => {
    setSending(true);
    setError("");
    try {
      await auth.loginWithPassword(email, password);
      setNeedsLogin(false);
      setPassword("");
      await restoreHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الدخول.");
    } finally {
      setSending(false);
    }
  };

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
      <View style={styles.headingRow}><View style={styles.headingCopy}><Text style={styles.header}>OQ VARENTO AI Chat</Text><Text style={styles.subheader}>{roleLabel} · محادثاتك ومواضيعك في مكان واحد</Text></View></View>
      {loading ? <ActivityIndicator color="#d4af37" /> : needsLogin ? (
        <View>
          <Text style={styles.note}>سجّل الدخول لاستعادة محادثاتك المحفوظة.</Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="البريد الإلكتروني" placeholderTextColor="#8b8268" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
          <TextInput value={password} onChangeText={setPassword} placeholder="كلمة المرور" placeholderTextColor="#8b8268" secureTextEntry style={styles.input} />
          <TouchableOpacity disabled={sending || !email.trim() || !password} onPress={signIn} style={styles.btn}>
            <Text style={styles.btnText}>{sending ? "..." : "تسجيل الدخول"}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.sessionHeader}><Text style={styles.sessionTitle}>مواضيع النقاش</Text><TouchableOpacity disabled={sending} onPress={startConversation} style={styles.newSession}><Text style={styles.newSessionText}>＋ محادثة جديدة</Text></TouchableOpacity></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sessions}>
            {conversations.map((item) => <TouchableOpacity key={item.id} onPress={() => openConversation(item.id)} style={[styles.sessionChip, item.id === conversationId && styles.sessionChipActive]}><Text numberOfLines={1} style={[styles.sessionText, item.id === conversationId && styles.sessionTextActive]}>{item.title || "محادثة"}</Text></TouchableOpacity>)}
          </ScrollView>
          <ScrollView style={styles.feed}>
            {messages.length === 0
              ? <Text style={styles.note}>ابدأ محادثة جديدة. ستُحفظ الرسائل في حسابك بعد نجاح الاتصال.</Text>
              : messages.map((message) => (
                <View key={message.id} style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}>
                  <Text style={styles.text}>{message.text}</Text>
                </View>
              ))}
          </ScrollView>
          <View style={styles.row}>
            <TextInput value={input} onChangeText={setInput} editable={!sending} placeholder="اكتب رسالتك..." placeholderTextColor="#8b8268" style={styles.input} multiline />
            <TouchableOpacity disabled={sending || !input.trim()} onPress={sendMessage} style={styles.btn}>
              <Text style={styles.btnText}>{sending ? "..." : "إرسال"}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Text style={styles.note}>المحادثة محفوظة على الخادم ومحمية برمز Bearer JWT؛ لا يوجد تحويل تلقائي إلى Sandbox.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 420, backgroundColor: "#101010", padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "#302817", width: "100%", minWidth: 0 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  headingCopy: { flex: 1, minWidth: 0 },
  header: { color: "#D4AF37", fontSize: 18, fontWeight: "800", marginBottom: 3 },
  subheader: { color: "#9D9688", fontSize: 11 },
  sessionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 7 },
  sessionTitle: { color: "#E9E2D2", fontSize: 12, fontWeight: "700" },
  newSession: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, borderWidth: 1, borderColor: "#6C5728" },
  newSessionText: { color: "#D4AF37", fontSize: 11, fontWeight: "700" },
  sessions: { flexDirection: "row", gap: 7, paddingBottom: 10 },
  sessionChip: { maxWidth: 190, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, backgroundColor: "#171717", borderWidth: 1, borderColor: "#292929" },
  sessionChipActive: { borderColor: "#9B792F", backgroundColor: "#211B10" },
  sessionText: { color: "#B9B3A7", fontSize: 11 },
  sessionTextActive: { color: "#F0D99D" },
  feed: { minHeight: 180, maxHeight: 340, marginBottom: 8, flexGrow: 1 },
  bubble: { padding: 10, borderRadius: 10, marginBottom: 6, maxWidth: "92%" },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  assistantBubble: { backgroundColor: "#17181d", alignSelf: "flex-start" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 8, alignItems: "flex-end", flexWrap: "wrap" },
  input: { flex: 1, minWidth: 0, backgroundColor: "#17181d", color: "#fff", borderRadius: 8, paddingHorizontal: 10, maxHeight: 110, marginTop: 8 },
  btn: { backgroundColor: "#D4AF37", borderRadius: 9, justifyContent: "center", alignItems: "center", paddingHorizontal: 16, minWidth: 76, minHeight: 44, marginTop: 8 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  note: { color: "#8b8268", fontSize: 10, marginTop: 8 },
  error: { color: "#ff8585", fontSize: 11, marginVertical: 6 },
});
