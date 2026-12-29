import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { MobileAuthClient } from "../../../packages/sdk/src/mobile-auth-client";
import { OWNER_API, type OwnerCeoChatResponse } from "../../../packages/sdk/src/api-contracts";
import { selectMessageReaction, sanitizePersonaReply } from "../../../packages/agents/src/persona-policy";

type ChatMessage = { id: string; role: "user" | "assistant" | "system"; text: string };
type Rating = "like" | "dislike";
export function OqVarentoChatPanel({ auth, ready }: { auth: MobileAuthClient; ready: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "init", role: "system", text: "واجهة استقبال أوامر Owner AI CEO. لا يتم عرض رد مولّد ما لم يصل من الخادم." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [ratings, setRatings] = useState<Record<string, Rating | null>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [dictating, setDictating] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);
  const recognitionRef = useRef<any>(null);
  const liveRef = useRef(false);
  const liveSessionRef = useRef<{ stop: () => Promise<void> | void } | null>(null);
  const stopSpeech = () => { const provider = auth.voiceProvider || (globalThis as any).OQVARENTO_VOICE_PROVIDER; try { (globalThis as any).speechSynthesis?.cancel(); void provider?.stopSpeaking?.(); } catch {} setSpeakingId(null); };
  const speakText = async (id: string, text: string) => { const voice=auth.voiceProvider||(globalThis as any).OQVARENTO_VOICE_PROVIDER;const globals=globalThis as any;if(speakingId===id){stopSpeech();return;} stopSpeech(); try{if(voice?.speak){setSpeakingId(id);await voice.speak(text,{language:"ar-EG",style:"young-egyptian-professional"});setSpeakingId(null);return;}if(!globals.speechSynthesis||!globals.SpeechSynthesisUtterance){Alert.alert("الاستماع غير متاح","يلزم محرك نطق متوافق أو تهيئة OQVARENTO_VOICE_PROVIDER.");return;}const utterance=new globals.SpeechSynthesisUtterance(text);utterance.lang="ar-EG";utterance.rate=.97;utterance.pitch=.98;utterance.onend=()=>setSpeakingId(null);utterance.onerror=()=>setSpeakingId(null);setSpeakingId(id);globals.speechSynthesis.speak(utterance);}catch{setSpeakingId(null);Alert.alert("تعذر تشغيل الصوت","حاول مرة أخرى.");} };
  const rateMessage=(messageId:string,rating:Rating)=>{const next=ratings[messageId]===rating?null:rating;setRatings((current)=>({...current,[messageId]:next}));void auth.submitMessageFeedback({messageId,rating:next,role:"assistant"}).catch(()=>{});};
  const startDictation=()=>{const voice=globalThis as any;const Ctor=voice.SpeechRecognition||voice.webkitSpeechRecognition;if(!Ctor){Alert.alert("الإملاء غير مدعوم","يمكنك الكتابة مباشرة أو تهيئة مزوّد إملاء.");return;}if(dictating){try{recognitionRef.current?.stop()}catch{}return;}try{const rec=new Ctor();rec.lang="ar-EG";rec.continuous=false;rec.interimResults=false;rec.onstart=()=>setDictating(true);rec.onresult=(event:any)=>{const spoken=event.results?.[0]?.[0]?.transcript||"";if(spoken)setInput((value)=>value?value+" "+spoken:spoken)};rec.onerror=()=>Alert.alert("الإملاء","تعذر تشغيل الإملاء الصوتي.");rec.onend=()=>{setDictating(false);recognitionRef.current=null};recognitionRef.current=rec;rec.start()}catch{setDictating(false);Alert.alert("الإملاء","تعذر بدء الإملاء.");}};
  const toggleLive=async()=>{if(liveRef.current){liveRef.current=false;try{await liveSessionRef.current?.stop?.()}catch{}liveSessionRef.current=null;try{recognitionRef.current?.stop()}catch{}recognitionRef.current=null;setLiveActive(false);stopSpeech();return;}const provider=auth.voiceProvider||(globalThis as any).OQVARENTO_VOICE_PROVIDER;if(provider?.startLive){try{liveRef.current=true;setLiveActive(true);liveSessionRef.current=await provider.startLive({language:"ar-EG",style:"young-egyptian-professional",onTranscript:(spoken:string)=>{if(spoken.trim())void sendMessage(spoken,true)},onState:(state:string)=>{if(state==="closed"||state==="error"){liveRef.current=false;setLiveActive(false);}}});return;}catch{liveRef.current=false;setLiveActive(false);}}const globals=globalThis as any;const Ctor=globals.SpeechRecognition||globals.webkitSpeechRecognition;if(!Ctor){Alert.alert("الصوت المباشر غير متاح","لم يُهيّأ مزوّد صوت مباشر ولا يدعم الجهاز التعرف الصوتي.");return;}try{const rec=new Ctor();rec.lang="ar-EG";rec.continuous=false;rec.interimResults=false;rec.onresult=(event:any)=>{const spoken=event.results?.[0]?.[0]?.transcript||"";if(spoken){liveRef.current=false;setLiveActive(false);try{rec.stop()}catch{}void sendMessage(spoken,true)}};rec.onerror=()=>{liveRef.current=false;setLiveActive(false)};rec.onend=()=>{if(!liveRef.current){recognitionRef.current=null;setLiveActive(false)}};recognitionRef.current=rec;liveRef.current=true;setLiveActive(true);rec.start()}catch{liveRef.current=false;setLiveActive(false);Alert.alert("الصوت المباشر","تعذر بدء الجلسة.");}};
  const sendMessage = async (provided?: string, fromLive = false) => {
    const content = (provided ?? input).trim();
    if (!content || busy || !ready) return;
    setBusy(true);
    try {
      const result = await auth.request<OwnerCeoChatResponse>("POST", OWNER_API.ceoChat, { content });
      if (result.status !== "LIVE" || !result.data.accepted) throw new Error("لم يؤكد الخادم استلام الرسالة.");
      const assistantId = "owner-ai-" + Date.now().toString(36);
      setMessages((prev) => [...prev, { id: result.data.messageId, role: "user", text: content }, { id: assistantId, role: "assistant", text: sanitizePersonaReply(result.data.assistantReply, content) }]);
      if (!provided) setInput("");
      if (fromLive) await speakText(assistantId, sanitizePersonaReply(result.data.assistantReply, content));
    } catch (error) {
      setMessages((prev) => [...prev, { id: "err-" + Date.now(), role: "system", text: error instanceof Error ? error.message : "تعذر إرسال الأمر." }]);
    } finally { setBusy(false); }
  };
  useEffect(() => () => { liveRef.current=false; try{void liveSessionRef.current?.stop?.()}catch{} liveSessionRef.current=null; try{recognitionRef.current?.stop()}catch{} stopSpeech(); }, []);
  return (
    <View style={styles.container}>
      <Text style={styles.header}>OQ VARENTO · Owner AI CEO</Text>
      <ScrollView style={[styles.feed,chatExpanded&&styles.feedExpanded]}>
        {messages.map((m) => <View key={m.id} style={[styles.messageGroup,m.role==="user"?styles.userGroup:m.role==="assistant"?styles.assistantGroup:styles.systemGroup]}><View style={[styles.bubble,m.role==="user"?styles.userBubble:m.role==="assistant"?styles.assistantBubble:styles.systemBubble]}><Text style={styles.text}>{m.text}</Text></View>{m.role==="user" && selectMessageReaction(m.text) ? <Text style={styles.actionText}>{selectMessageReaction(m.text)}</Text> : null}{m.role==="assistant"?<View style={styles.messageActions}><TouchableOpacity onPress={()=>void speakText(m.id,m.text)} style={[styles.actionButton,styles.listenButton,speakingId===m.id&&styles.actionActive]}><Text style={styles.listenText}>{speakingId===m.id?"■ إيقاف":"◖ استماع"}</Text></TouchableOpacity><TouchableOpacity onPress={()=>rateMessage(m.id,"like")} style={[styles.actionButton,ratings[m.id]==="like"&&styles.actionActive]}><Text style={styles.actionText}>👍</Text></TouchableOpacity><TouchableOpacity onPress={()=>rateMessage(m.id,"dislike")} style={[styles.actionButton,ratings[m.id]==="dislike"&&styles.actionActive]}><Text style={styles.actionText}>👎</Text></TouchableOpacity></View>:null}</View>)}
      </ScrollView>
      <View style={styles.row}>
        <TouchableOpacity onPress={startDictation} style={[styles.micButton,dictating&&styles.actionActive]}><Text style={styles.actionText}>{dictating?"■":"🎙"}</Text></TouchableOpacity>
        <TouchableOpacity onPress={toggleLive} style={[styles.liveButton,liveActive&&styles.actionActive]}><Text style={styles.liveText}>{liveActive?"LIVE · إيقاف":"LIVE"}</Text></TouchableOpacity>
        <TextInput value={input} onChangeText={setInput} onFocus={() => setChatExpanded(true)} editable={ready && !busy} placeholder="اكتب أمرك للمدير التنفيذي..." placeholderTextColor="#8b8268" style={styles.input} multiline />
        <TouchableOpacity disabled={!ready || busy || !input.trim()} onPress={() => void sendMessage()} style={[styles.btn, (!ready || busy) && styles.disabled]}>{busy ? <ActivityIndicator color="#0c0c0e" /> : <Text style={styles.btnText}>إرسال</Text>}</TouchableOpacity>
      </View>
      <Text style={styles.note}>كل طلب يتطلب جلسة Bearer JWT صالحة وتحقق Step-up 2FA حديثًا على الخادم. لا يوجد Sandbox fallback.</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { minHeight: 300, backgroundColor: "#0c0c0e", padding: 12, borderRadius: 12 },
  header: { color: "#d4af37", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  feed: { minHeight: 180, maxHeight: 320, marginBottom: 8 },
  feedExpanded: { minHeight: 260, maxHeight: 540 },
  messageGroup: { maxWidth: "96%", marginBottom: 9 },
  userGroup: { alignSelf: "flex-end" }, assistantGroup: { alignSelf: "flex-start" }, systemGroup: { alignSelf: "center" },
  bubble: { padding: 10, borderRadius: 10 },
  userBubble: { backgroundColor: "#1f1d16", alignSelf: "flex-end" },
  assistantBubble: { backgroundColor: "#17181d", borderColor: "#725b2a", borderWidth: 1 }, systemBubble: { backgroundColor: "#10141b" },
  text: { color: "#f5f2e8", fontSize: 14 },
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  messageActions:{flexDirection:"row",alignItems:"center",gap:7,marginTop:6}, actionButton:{minWidth:34,minHeight:30,borderRadius:9,borderWidth:1,borderColor:"#343943",backgroundColor:"#171a20",alignItems:"center",justifyContent:"center",paddingHorizontal:9}, listenButton:{borderColor:"#9a7835",backgroundColor:"#2b2416"}, listenText:{color:"#e5c879",fontSize:11,fontWeight:"700"}, actionText:{color:"#e6e8ed",fontSize:13}, actionActive:{borderColor:"#d4af37",backgroundColor:"#302719",shadowColor:"#d4af37",shadowOpacity:.45,shadowRadius:7,elevation:4}, micButton:{width:36,height:36,borderRadius:20,borderWidth:1,borderColor:"#41556d",backgroundColor:"#182438",alignItems:"center",justifyContent:"center"},liveButton:{minHeight:36,borderRadius:20,borderWidth:1,borderColor:"#9a7835",backgroundColor:"#292316",alignItems:"center",justifyContent:"center",paddingHorizontal:8},liveText:{color:"#e5c879",fontSize:10,fontWeight:"800"},
  input: { flex: 1, minWidth: 0, backgroundColor: "#17181d", color: "#fff", borderRadius: 8, paddingHorizontal: 10, minHeight: 42 },
  btn: { backgroundColor: "#d4af37", borderRadius: 8, justifyContent: "center", alignItems: "center", paddingHorizontal: 14, minHeight: 42 },
  disabled: { opacity: 0.45 },
  btnText: { color: "#0c0c0e", fontWeight: "700" },
  note: { color: "#8b8268", fontSize: 10, marginTop: 8 },
});
