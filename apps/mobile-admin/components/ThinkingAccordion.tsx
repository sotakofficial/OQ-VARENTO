import React, { useState } from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import {
  safeThinkingReference,
  safeThinkingStep,
  type ThinkingReferenceView,
  type ThinkingStepView
} from "../../../packages/owner-assistant/src/thinking-accordion-model";

export interface ThinkingAccordionProps {
  readonly steps: readonly ThinkingStepView[];
  readonly references?: readonly ThinkingReferenceView[];
  readonly onOpenReference?: (reference: ThinkingReferenceView) => void;
}

export function ThinkingAccordion({ steps, references = [], onOpenReference }: ThinkingAccordionProps) {
  const [expanded, setExpanded] = useState(false);
  const safeSteps = steps.map(safeThinkingStep);
  const safeReferences = references.map(safeThinkingReference);
  return (
    <View style={styles.panel}>
      <Pressable onPress={() => setExpanded((value) => !value)} style={styles.heading}>
        <Text style={styles.title}>خطوات التنفيذ والمراجع</Text>
        <Text style={styles.toggle}>{expanded ? "إخفاء −" : "عرض +"}</Text>
      </Pressable>
      {expanded && (
        <View>
          {safeSteps.map((step) => (
            <View key={step.id} style={styles.step}>
              <Text style={styles.stepTitle}>{step.label}</Text>
              <Text style={styles.status}>{step.status}</Text>
              {step.summary ? <Text style={styles.summary}>{step.summary}</Text> : null}
            </View>
          ))}
          {safeReferences.length > 0 && <Text style={styles.section}>المراجع</Text>}
          {safeReferences.map((reference) => (
            <Pressable key={reference.id} onPress={() => onOpenReference?.(reference)} style={styles.reference}>
              <Text style={styles.referenceText}>{reference.label}</Text>
              <Text style={styles.referenceHint}>{reference.href ? "فتح مرجع آمن" : "مرجع داخلي"}</Text>
            </Pressable>
          ))}
          <Text style={styles.note}>يُعرض ملخص العمل القابل للمراجعة فقط؛ لا تُعرض المداولات الداخلية أو الأسرار أو Stack Traces.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: "transparent", borderColor: "#1B2433", borderWidth: 1, borderRadius: 10, padding: 11, marginVertical: 8 },
  heading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#AEB8C8", fontWeight: "700", fontSize: 13 },
  toggle: { color: "#9CA8BA", fontWeight: "600", fontSize: 11 },
  step: { borderTopColor: "#293449", borderTopWidth: 1, paddingVertical: 9 },
  stepTitle: { color: "#F5F1E8", fontWeight: "800" },
  status: { color: "#91D6A9", fontSize: 10, marginTop: 3, textTransform: "uppercase" },
  summary: { color: "#AEB8C8", fontSize: 12, marginTop: 5, lineHeight: 18 },
  section: { color: "#AEB8C8", fontWeight: "700", marginTop: 10, marginBottom: 5 },
  reference: { paddingVertical: 7, borderTopColor: "#293449", borderTopWidth: 1 },
  referenceText: { color: "#F5F1E8", fontSize: 12 },
  referenceHint: { color: "#91D6A9", fontSize: 10, marginTop: 2 },
  note: { color: "#AEB8C8", fontSize: 10, lineHeight: 16, marginTop: 9 }
});
