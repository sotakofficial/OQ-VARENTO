import type { EmployeeCode } from "./registry-23";

export type ReferenceStatus = "HOLD" | "REFERENCE_ONLY";
export const SECTORS = Object.freeze([
  "إدارة المنصة","البحث والتحليل","الاستراتيجية","المنتجات","الهندسة والبرمجة",
  "البنية التحتية","الأمن والخصوصية","الجودة والحوكمة","المحتوى","الصوت والإنتاج",
  "الصور والفيديو","التصميم وتجربة المستخدم","التسويق","المبيعات","القنوات",
  "الشراكات","خدمة العملاء","التجارة الإلكترونية","العمليات","الموارد البشرية",
  "المالية","القانون والامتثال","التعليم والتدريب","البيانات والقياس","النمو والابتكار",
] as const);
export type Sector = typeof SECTORS[number];

const TOOL_NAMES = [
  "SearXNG","ddgs","LangGraph","crewAI","Chroma","Dify","Flowise","OpenHands","bolt.diy",
  "Qwen-2.5-Coder-32B","Docker_Sandbox","Unsloth","VoiceTuT-TTS","Kokoro-82M",
  "Fish Speech","F5-TTS","3arab-TTS","FLUX.1-schnell","MoneyPrinterTurbo","FFmpeg",
  "Postiz","Penpot","shadcn/ui","n8n","Chatwoot","Mautic","MedusaJS","ERPNext (egypt-ar)",
  "Odoo Community","Semgrep","Guardrails AI",
] as const;
const TOOL_SECTORS: readonly Sector[] = [
  "البحث والتحليل","البحث والتحليل","الاستراتيجية","الاستراتيجية","البيانات والقياس",
  "المنتجات","المنتجات","الهندسة والبرمجة","الهندسة والبرمجة","الهندسة والبرمجة",
  "البنية التحتية","الهندسة والبرمجة","الصوت والإنتاج","الصوت والإنتاج","الصوت والإنتاج",
  "الصوت والإنتاج","الصوت والإنتاج","الصور والفيديو","الصور والفيديو","الصور والفيديو",
  "القنوات","التصميم وتجربة المستخدم","التصميم وتجربة المستخدم","العمليات","خدمة العملاء",
  "التسويق","التجارة الإلكترونية","العمليات","العمليات","الأمن والخصوصية","الأمن والخصوصية",
];
const EMPLOYEES = Array.from({ length: 23 }, (_, i) => `EMP-${String(i + 1).padStart(3,"0")}` as EmployeeCode);
export interface ReferenceTool {
  readonly name: string; readonly sector: Sector; readonly responsibleEmployee: EmployeeCode;
  readonly status: ReferenceStatus; readonly execution: "DISABLED"; readonly sourceRef: string;
}
export const REFERENCE_TOOLS: readonly ReferenceTool[] = Object.freeze(TOOL_NAMES.map((name, i) => Object.freeze({
  name, sector: TOOL_SECTORS[i]!, responsibleEmployee: EMPLOYEES[i % EMPLOYEES.length]!,
  status: "HOLD" as const, execution: "DISABLED" as const, sourceRef: `reference-only:${name}`,
})));
export const REFERENCE_STACK_REGISTRY = Object.freeze({
  status: "HOLD" as const,
  stacks: Object.freeze([
    Object.freeze({ id:"OmniAgent_Core_v1", status:"REFERENCE_ONLY" as const, sectors:SECTORS, toolNames:TOOL_NAMES.slice(0,12), taskCount:19 }),
    Object.freeze({ id:"Global_AI_Empire_OS", status:"REFERENCE_ONLY" as const, sectors:SECTORS, toolNames:TOOL_NAMES, taskCount:19 }),
  ]),
  sectors: SECTORS,
  employees: EMPLOYEES,
  tools: REFERENCE_TOOLS,
  externalExecutionEnabled: false,
  networkFetchEnabled: false,
  secretForwardingEnabled: false,
});
export function validateReferenceStackRegistry(): readonly string[] {
  const errors:string[]=[];
  if (SECTORS.length!==25) errors.push("SECTOR_COUNT_INVALID");
  if (EMPLOYEES.length!==23) errors.push("EMPLOYEE_COUNT_INVALID");
  if (REFERENCE_TOOLS.some(t=>t.status!=="HOLD"||t.execution!=="DISABLED")) errors.push("REFERENCE_TOOL_NOT_HELD");
  return Object.freeze(errors);
}
