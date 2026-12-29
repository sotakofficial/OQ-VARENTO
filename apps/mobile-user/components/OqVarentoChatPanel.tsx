import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Alert } from "react-native";
import type { MobileAuthClient } from "../../../packages/sdk/src/mobile-auth-client";
import type { ConversationMessage } from "../../../packages/sdk/src/api-contracts";
import { selectMessageReaction, sanitizePersonaReply } from "../../../packages/agents/src/persona-policy";

type ChatMessage = { id: string; role: "user" | "assistant" | "system"; text: string };
type Rating = "like" | "dislike";

export function OqVarentoChatPanel({ auth, roleLabel = "المدير الشخصي" }: { auth: MobileAuthClient; roleLabel?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [ratings, setRatings] = useState<Record<string, Rating | null>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [dictating, setDictating] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);
  const recognitionRef = useRef<any>(null);
  const liveRef = useRef(false);
  const liveSessionRef = useRef<{ stop: () => Promise<void> | void } | null>(null);
  const stopSpeech = () => { const provider = auth.voiceProvider || (globalThis as any).OQVARENTO_VOICE_PROVIDER; try { (globalThis as any).speechSynthesis?.cancel(); void provider?.stopSpeaking?.(); } catch {} setSpeakingId(null); };
  const speakText = async (id: string, text: string) => { const voice = auth.voiceProvider || (globalThis as any).OQVARENTO_VOICE_PROVIDER; const globals = globalThis as any; if (speakingId === id) { stopSpeech(); return; } stopSpeech(); try { if (voice.OQVARENTO_VOICE_PROVIDER?.speak) { setSpeakingId(id); await voice.OQVARENTO_VOICE_PROVIDER.speak(text,{language:"ar-EG",style:"warm-professional"}); setSpeakingId(null); return; } if (!voice.speechSynthesis || !voice.SpeechSynthesisUtterance) { Alert.alert("الاستماع غير متاح","يلزم محرك نطق متوافق أو تهيئة OQVARENTO_VOICE_PROVIDER."); return; } const utterance=new voice.SpeechSynthesisUtterance(text); utterance.lang="ar-EG"; utterance.rate=.97; utterance.pitch=.98; utterance.onend=()=>setSpeakingId(null); utterance.onerror=()=>setSpeakingId(null); setSpeakingId(id); globals.speechSynthesis.speak(utterance); } catch { setSpeakingId(null); Alert.alert("تعذر تشغيل الصوت","حاول مرة أخرى."); } };
  const rateMessage = (messageId: string, rating: Rating) => { const next=ratings[messageId]===rating?null:rating; setRatings((current)=>({...current,[messageId]:next})); void auth.submitMessageFeedback({messageId,rating:next,role:"assistant"}).catch(()=>{}); };
  const startDictation = () => { const voice=globalThis as any; const Ctor=voice.SpeechRecognition||voice.webkitSpeechRecognition; if(!Ctor){Alert.alert("الإملاء غير مدعوم","اكتب رسالتك مباشرة أو هيّئ مزوّد إملاء.");return;} if(dictating){try{recognitionRef.current?.stop()}catch{}return;} try{const rec=new Ctor();rec.lang="ar-EG";rec.continuous=false;rec.interimResults=false;rec.onstart=()=>setDictating(true);rec.onresult=(event:any)=>{const spoken=event.results?.[0]?.[0]?.transcript||"";if(spoken)setInput((value)=>value?value+" "+spoken:spoken)};rec.onerror=()=>setError("تعذر تشغيل الإملاء الصوتي.");rec.onend=()=>{setDictating(false);recognitionRef.current=null};recognitionRef.current=rec;rec.start()}catch{setDictating(false);setError("تعذر بدء الإملاء الصوتي.");} };
  const toggleLive = async () => { if(liveRef.current){liveRef.current=false;try{await liveSessionRef.current?.stop?.()}catch{}liveSessionRef.current=null;try{recognitionRef.current?.stop()}catch{}recognitionRef.current=null;setLiveActive(false);stopSpeech();return;} const provider=auth.voiceProvider||(globalThis as any).OQVARENTO_VOICE_PROVIDER; if(provider?.startLive){try{liveRef.current=true;setLiveActive(true);liveSessionRef.current=await provider.startLive({language:"ar-EG",style:"young-egyptian-professional",onTranscript:(spoken:string)=>{if(spoken.trim())void sendMessage(spoken,true)},onState:(state:string)=>{if(state==="closed"||state==="error"){liveRef.current=false;setLiveActive(false);}}});return;}catch{liveRef.current=false;setLiveActive(false);}} const globals=globalThis as any;const Ctor=globals.SpeechRecognition||globals.webkitSpeechRecognition;if(!Ctor){Alert.alert("الصوت المباشر غير متاح","لم يُهيّأ مزوّد صوت مباشر ولا يدعم الجهاز التعرف الصوتي.");return;} try{const rec=new Ctor();rec.lang="ar-EG";rec.continuous=false;rec.interimResults=false;rec.onresult=(event:any)=>{const spoken=event.results?.[0]?.[0]?.transcript||"";if(spoken){liveRef.current=false;setLiveActive(false);try{rec.stop()}catch{}void sendMessage(spoken,true)}};rec.onerror=()=>{liveRef.current=false;setLiveActive(false);setError("انقطع التعرف الصوتي؛ أعد تشغيل الجلسة.");};rec.onend=()=>{if(!liveRef.current){recognitionRef.current=null;setLiveActive(false)}};recognitionRef.current=rec;liveRef.current=true;setLiveActive(true);rec.start()}catch{liveRef.current=false;setLiveActive(false);setError("تعذر بدء جلسة الصوت.");} };

  const mapMessages = (items: ConversationMessage[]) => {
    let latestUserMessage = "";
    return items.map((item) => {
      if (item.role === "user") latestUserMessage = item.content_text;
      return { id: item.id, role: item.role, text: item.role === "assistant" ? sanitizePersonaReply(item.content_text, latestUserMessage) : item.content_text };
    });
  };

  const restoreHistory = async () => {
    const listed = await auth.listConversations();
    let id = listed.data.conversations[0]?.id;
    if (!id) id = (await auth.createConversation("محادثة المدير الشخصي")).data.id;
    const restored = await auth.getConversationMessages(id);
    setConversationId(id);
    setMessages(mapMessages(restored.data.messages));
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
    return () => { active = false; liveRef.current = false; try { void liveSessionRef.current?.stop?.(); } catch {} liveSessionRef.current = null; try { recognitionRef.current?.stop(); } catch {} stopSpeech(); };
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

  const sendMessage = async (provided?: string, fromLive = false) => {
    const content = (provided ?? input).trim();
    if (!content || sending) return;
    setSending(true);
    setError("");
    try {
      let id = conversationId;
      if (!id) id = (await auth.createConversation("محادثة المدير الشخصي")).data.id;
      await auth.sendPersonalAssistantMessage(id, content);
      const restored = await auth.getConversationMessages(id);
      setConversationId(id);
      const nextMessages = mapMessages(restored.data.messages);
      setMessages(nextMessages);
      if (!provided) setInput("");
      if (fromLive) { const reply = nextMessages.filter((item) => item.role === "assistant").slice(-1)[0]; if (reply) await speakText(reply.id, reply.text); }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إرسال الرسالة.");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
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
          <ScrollView style={[styles.feed, chatExpanded && styles.feedExpanded]}>
            {messages.length === 0
              ? <Text style={styles.note}>ابدأ محادثة جديدة. ستُحفظ الرسائل في حسابك بعد نجاح الاتصال.</Text>
              : messages.map((message) => (
                <View key={message.id} style={[styles.messageGroup, message.role === "user" ? styles.userGroup : message.role === "assistant" ? styles.assistantGroup : styles.systemGroup]}>
                  <View style={[styles.bubble, message.role === "user" ? styles.userBubble : message.role === "assistant" ? styles.assistantBubble : styles.systemBubble]}>
                    <Text style={styles.text}>{message.text}</Text>
                  </View>
                  {message.role === "user" && selectMessageReaction(message.text) ? <Text style={styles.actionText}>{selectMessageReaction(message.text)}</Text> : null}
                  {message.role === "assistant" ? <View style={styles.messageActions}>
                    <TouchableOpacity onPress={() => void speakText(message.id, message.text)} style={[styles.actionButton, styles.listenButton, speakingId === message.id && styles.actionActive]}><Text style={styles.listenText}>{speakingId === message.id ? "■ إيقاف" : "◖ استماع"}</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => rateMessage(message.id, "like")} style={[styles.actionButton, ratings[message.id] === "like" && styles.actionActive]}><Text style={styles.actionText}>👍</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => rateMessage(message.id, "dislike")} style={[styles.actionButton, ratings[message.id] === "dislike" && styles.actionActive]}><Text style={styles.actionText}>👎</Text></TouchableOpacity>
                  </View> : null}
                </View>
              ))}
          </ScrollView>
          <View style={styles.row}>
            <TouchableOpacity onPress={startDictation} style={[styles.micButton, dictating && styles.actionActive]}><Text style={styles.actionText}>{dictating ? "■" : "🎙"}</Text></TouchableOpacity>
            <TouchableOpacity onPress={toggleLive} style={[styles.liveButton, liveActive && styles.actionActive]}><Text style={styles.liveText}>{liveActive ? "LIVE · إيقاف" : "LIVE"}</Text></TouchableOpacity>
            <TextInput value={input} onChangeText={setInput} onFocus={() => setChatExpanded(true)} editable={!sending} placeholder="اكتب رسالتك..." placeholderTextColor="#8b8268" style={styles.input} multiline />
            <TouchableOpacity disabled={sending || !input.trim()} onPress={() => void sendMessage()} style={styles.btn}>
              <Text style={styles.btnText}>{sending ? "..." : "إرسال"}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 300, backgroundColor: "#0c0c0e", padding: 12, borderRadius: 12 },
  header: { color: "#d4af37", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  feed: { minHeight: 180, maxHeight: 320, marginBottom: 8 },
  feedExpanded: { minHeight: 260, maxHeight: 540 },
  messageGroup: { maxWidth: "96%", marginBottom: 9 },
  userGroup: { alignSelf: "flex-end" },
  assistantGroup: { alignSelf: "flex-start" },
  systemGroup: { alignSelf: "center" },
  bubble: { padding: 10, borderRadius: 10, maxWidth: "100%" },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  assistantBubble: { backgroundColor: "#17181d", borderColor: "#725b2a", borderWidth: 1 },
  systemBubble: { backgroundColor: "#10141b" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  input: { flex: 1, minWidth: 0, backgroundColor: "#17181d", color: "#fff", borderRadius: 8, paddingHorizontal: 10, maxHeight: 110, marginTop: 8 },
  btn: { backgroundColor: "#d4af37", borderRadius: 8, justifyContent: "center", paddingHorizontal: 14, marginTop: 8 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  messageActions: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 6 },
  actionButton: { minWidth: 34, minHeight: 30, borderRadius: 9, borderWidth: 1, borderColor: "#343943", backgroundColor: "#171a20", alignItems: "center", justifyContent: "center", paddingHorizontal: 9 },
  listenButton: { borderColor: "#9a7835", backgroundColor: "#2b2416" },
  listenText: { color: "#e5c879", fontSize: 11, fontWeight: "700" },
  actionText: { color: "#e6e8ed", fontSize: 13 },
  actionActive: { borderColor: "#d4af37", backgroundColor: "#302719", shadowColor: "#d4af37", shadowOpacity: 0.45, shadowRadius: 7, elevation: 4 },
  micButton: { width: 36, height: 36, borderRadius: 20, borderWidth: 1, borderColor: "#41556d", backgroundColor: "#182438", alignItems: "center", justifyContent: "center" },
  liveButton: { minHeight: 36, borderRadius: 20, borderWidth: 1, borderColor: "#9a7835", backgroundColor: "#292316", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  liveText: { color: "#e5c879", fontSize: 10, fontWeight: "800" },
  note: { color: "#8b8268", fontSize: 10, marginTop: 8 },
  error: { color: "#ff8585", fontSize: 11, marginVertical: 6 },
});
