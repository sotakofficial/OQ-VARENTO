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
  readonly status: "HOLD"; readonly classification: "REFERENCE_ONLY"; readonly execution: "DISABLED"; readonly sourceRef: string;
}


const OWNER_SUPERVISED_TOOL_NAMES = [
  "Gemini/Nano Banana","Muse","FLUX","Viralio","Leonardo","Ideogram","ChatGPT","Grok","Canva","Figma",
  "Krea","Flow","HeyGen","Luma","Kling","Vidnoz","Akool","sync.so","FreeLipSync","ElevenLabs",
  "Gemini TTS","Antigravity","Claude","Qwen","DeepSeek","Perplexity","NotebookLM","n8n","Clay","PWABuilder",
  "decompiler.com","Sentry","Codemagic","Diawi","Appetize","gofile","apksigner","Instinct","VidoGrid",
  "Google AI Studio","GitHub","Apktool M","Code on the Go","Shizuku","MarkItDown","MCP",
] as const;
const OWNER_TOOL_SECTORS: readonly Sector[] = [
  "الصور والفيديو","التصميم وتجربة المستخدم","الصور والفيديو","الصور والفيديو","الصور والفيديو","التصميم وتجربة المستخدم",
  "الجودة والحوكمة","الجودة والحوكمة","التصميم وتجربة المستخدم","التصميم وتجربة المستخدم","الصور والفيديو","الصور والفيديو",
  "الصور والفيديو","الصور والفيديو","الصور والفيديو","الصور والفيديو","الصور والفيديو","الصوت والإنتاج","الصوت والإنتاج",
  "الصوت والإنتاج","الصوت والإنتاج","الهندسة والبرمجة","الهندسة والبرمجة","البحث والتحليل","الهندسة والبرمجة",
  "البحث والتحليل","التعليم والتدريب","العمليات","العمليات","الهندسة والبرمجة","الهندسة والبرمجة","الجودة والحوكمة",
  "الهندسة والبرمجة","الهندسة والبرمجة","الهندسة والبرمجة","البنية التحتية","الهندسة والبرمجة","البنية التحتية",
  "الصور والفيديو","البحث والتحليل","الهندسة والبرمجة","الهندسة والبرمجة","الهندسة والبرمجة","البنية التحتية",
  "البيانات والقياس","البنية التحتية",
] as const;
const OWNER_SUPERVISED_REFERENCE_TOOLS: readonly ReferenceTool[] = Object.freeze(
  OWNER_SUPERVISED_TOOL_NAMES.map((name, i) => Object.freeze({
    name,
    sector: OWNER_TOOL_SECTORS[i]!,
    responsibleEmployee: EMPLOYEES[(i + 7) % EMPLOYEES.length]!,
    status: "HOLD" as const,
    classification: "REFERENCE_ONLY" as const,
    execution: "DISABLED" as const,
    sourceRef: `owner-reference-only:${name}`,
  })),
);
export const REQUESTED_46_TOOL_NAMES = OWNER_SUPERVISED_TOOL_NAMES;
export const OWNER_TOOL_EXCEPTIONS = Object.freeze({
  "ElevenLabs":"HOLD",
  "Gemini TTS":"HOLD",
  "Zero-Shot Voice Cloning":"HOLD",
  "apksigner":"HOLD",
  "Shizuku":"HOLD",
  "n8n":"HOLD",
  "MCP":"HOLD",
} as const);

const BASE_REFERENCE_TOOLS: readonly ReferenceTool[] = Object.freeze(TOOL_NAMES.map((name, i) => Object.freeze({
  name, sector: TOOL_SECTORS[i]!, responsibleEmployee: EMPLOYEES[i % EMPLOYEES.length]!,
  status: "HOLD" as const, classification: "REFERENCE_ONLY" as const, execution: "DISABLED" as const, sourceRef: `reference-only:${name}`,
})));
const ALL_REFERENCE_TOOLS = [...BASE_REFERENCE_TOOLS, ...OWNER_SUPERVISED_REFERENCE_TOOLS];
export const REFERENCE_TOOLS: readonly ReferenceTool[] = Object.freeze(
  ALL_REFERENCE_TOOLS.filter((tool, index) => ALL_REFERENCE_TOOLS.findIndex(candidate => candidate.name === tool.name) === index),
);
export const REFERENCE_STACK_REGISTRY = Object.freeze({
  status: "HOLD" as const,
  stacks: Object.freeze([
    Object.freeze({ id:"OmniAgent_Core_v1", status:"REFERENCE_ONLY" as const, sectors:SECTORS, toolNames:TOOL_NAMES.slice(0,12), taskCount:19 }),
    Object.freeze({ id:"Global_AI_Empire_OS", status:"REFERENCE_ONLY" as const, sectors:SECTORS, toolNames:TOOL_NAMES, taskCount:19 }),
  ]),
  sectors: SECTORS,
  employees: EMPLOYEES,
  tools: REFERENCE_TOOLS,
  requested46ToolNames: REQUESTED_46_TOOL_NAMES,
  ownerToolExceptions: OWNER_TOOL_EXCEPTIONS,
  externalExecutionEnabled: false,
  networkFetchEnabled: false,
  secretForwardingEnabled: false,
});
export function validateReferenceStackRegistry(): readonly string[] {
  const errors:string[]=[];
  if (SECTORS.length!==25) errors.push("SECTOR_COUNT_INVALID");
  if (EMPLOYEES.length!==23) errors.push("EMPLOYEE_COUNT_INVALID");
  if (REFERENCE_TOOLS.some(t=>t.status!=="HOLD"||t.classification!=="REFERENCE_ONLY"||t.execution!=="DISABLED")) errors.push("REFERENCE_TOOL_NOT_HELD");
  if (REQUESTED_46_TOOL_NAMES.length!==46) errors.push("OWNER_REFERENCE_TOOL_COUNT_INVALID");
  if (OWNER_SUPERVISED_REFERENCE_TOOLS.some(t=>t.status!=="HOLD"||t.execution!=="DISABLED")) errors.push("OWNER_REFERENCE_TOOL_NOT_HELD");
  return Object.freeze(errors);
}
