import React, { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View, Pressable, StyleSheet } from "react-native";

const palette = { text: "#F5F1E8", muted: "#AEB8C8", gold: "#D4AF37", line: "#1B2433", surface: "#0D1420" };

export function PersonalProductionStudio() {
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("الجمهور المهتم");
  const [platform, setPlatform] = useState<"TikTok" | "YouTube Shorts" | "Instagram Reels">("TikTok");
  const [scheduleDraft, setScheduleDraft] = useState("");
  const [partner, setPartner] = useState("");
  const [notes, setNotes] = useState("");
  const [generated, setGenerated] = useState(false);

  const plan = useMemo(() => {
    const subject = topic.trim() || "فكرة الفيديو";
    return {
      hook: "استنى لحظة… فيه طريقة أبسط لفهم " + subject + "!",
      script: "المقدمة: " + subject + ".\nالقيمة: اشرح نقطة واحدة واضحة بمثال سريع يناسب " + audience + ".\nالخاتمة: جرّب الخطوة دي وشاركنا النتيجة.",
      voiceover: "تعليق صوتي عربي مقترح: " + subject + ". خلّينا نشرحها ببساطة، خطوة بخطوة.",
      safeZones: "احتفظ بالنص والعناصر المهمة داخل المنطقة الوسطى الآمنة. اترك هامشًا أعلى وأسفل الفيديو لعناصر واجهة المنصة؛ راجع معاينة المنصة قبل التصدير."
    };
  }, [topic, audience]);

  return <ScrollView style={styles.wrap} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>استوديو الإنتاج الشخصي</Text>
    <Text style={styles.subtitle}>تجهيز سيناريو وHook وتعليق صوتي نصي وSafe Zones والجدولة والشراكات — كلها مسودات محلية.</Text>
    <Text style={styles.label}>موضوع الفيديو</Text>
    <TextInput value={topic} onChangeText={(value) => { setTopic(value); setGenerated(false); }} placeholder="مثال: نصائح للمشروعات الصغيرة" placeholderTextColor="#778397" style={styles.input} />
    <Text style={styles.label}>الجمهور</Text>
    <TextInput value={audience} onChangeText={setAudience} placeholder="الجمهور المستهدف" placeholderTextColor="#778397" style={styles.input} />
    <Text style={styles.label}>المنصة</Text>
    <View style={styles.choices}>{(["TikTok", "YouTube Shorts", "Instagram Reels"] as const).map((item) => <Pressable key={item} onPress={() => setPlatform(item)} style={[styles.choice, platform === item && styles.choiceActive]}><Text style={[styles.choiceText, platform === item && styles.choiceTextActive]}>{item}</Text></Pressable>)}</View>
    <Pressable style={styles.primary} onPress={() => setGenerated(true)}><Text style={styles.primaryText}>تجهيز مسودة الفيديو</Text></Pressable>
    {generated && <View style={styles.result}>
      <Result title="Hook" text={plan.hook} />
      <Result title="السيناريو" text={plan.script} />
      <Result title="التعليق الصوتي العربي" text={plan.voiceover} />
      <Result title="Safe Zones" text={plan.safeZones} />
      <Text style={styles.meta}>المنصة: {platform} · الصوت: نص تجريبي فقط، لا يوجد توليد صوت حي.</Text>
    </View>}
    <Text style={styles.label}>موعد النشر المقترح</Text>
    <TextInput value={scheduleDraft} onChangeText={setScheduleDraft} placeholder="اكتب اليوم والوقت المقترحين" placeholderTextColor="#778397" style={styles.input} />
    <Text style={styles.meta}>لا يتم إنشاء جدولة فعلية أو إرسال منشور لأي منصة.</Text>
    <Text style={styles.label}>الشراكة أو العميل</Text>
    <TextInput value={partner} onChangeText={setPartner} placeholder="اسم العلامة أو جهة التواصل" placeholderTextColor="#778397" style={styles.input} />
    <TextInput value={notes} onChangeText={setNotes} placeholder="ملاحظات المتابعة أو العرض المقترح" placeholderTextColor="#778397" style={[styles.input, styles.multiline]} multiline />
    <Text style={styles.meta}>بيانات الشراكة تبقى في هذه المسودة ولا تُرسل إلى CRM أو جهة خارجية.</Text>
    <View style={styles.footer}><Text style={styles.footerText}>SANDBOX_MOCK · لا نشر حي · لا جدولة خارجية · لا شراء أو دفع</Text></View>
  </ScrollView>;
}

function Result({ title, text }: { title: string; text: string }) {
  return <View style={styles.resultItem}><Text style={styles.resultTitle}>{title}</Text><Text style={styles.resultText}>{text}</Text></View>;
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  content: { paddingBottom: 18 },
  title: { color: palette.text, fontSize: 18, fontWeight: "800", fontFamily: '"IBM Plex Sans Arabic", Inter, system-ui, sans-serif' },
  subtitle: { color: palette.muted, fontSize: 11, lineHeight: 19, marginTop: 6 },
  label: { color: palette.muted, fontSize: 11, marginTop: 15, marginBottom: 5 },
  input: { backgroundColor: "#080D17", color: palette.text, borderColor: palette.line, borderWidth: 1, borderRadius: 10, padding: 11, textAlign: "right", fontSize: 12 },
  multiline: { minHeight: 75, textAlignVertical: "top", marginTop: 8 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  choice: { borderWidth: 1, borderColor: palette.line, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 7 },
  choiceActive: { borderColor: palette.gold },
  choiceText: { color: palette.muted, fontSize: 10 },
  choiceTextActive: { color: palette.gold },
  primary: { backgroundColor: palette.gold, borderRadius: 10, padding: 12, alignItems: "center", marginTop: 14 },
  primaryText: { color: "#070A12", fontSize: 12, fontWeight: "900" },
  result: { backgroundColor: palette.surface, borderRadius: 11, padding: 12, marginTop: 12 },
  resultItem: { borderBottomColor: palette.line, borderBottomWidth: 1, paddingVertical: 8 },
  resultTitle: { color: palette.gold, fontSize: 11, fontWeight: "800" },
  resultText: { color: palette.text, fontSize: 12, lineHeight: 20, marginTop: 4 },
  meta: { color: palette.muted, fontSize: 10, lineHeight: 17, marginTop: 8 },
  footer: { borderTopColor: palette.line, borderTopWidth: 1, paddingTop: 12, marginTop: 16 },
  footerText: { color: palette.muted, fontSize: 10 }
});
