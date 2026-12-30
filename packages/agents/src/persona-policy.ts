import { getEmployeeToneInstruction } from "./tone-persona-pack";
import { EMPLOYEE_REGISTRY } from "./registry-23";
export const PERSONA_TONE_POLICY = [
"النبرة الافتراضية: لهجة مصرية طبيعية راقية وودودة، مباشرة ومختصرة، بلا فصحى مصطنعة أو رطانة.",
"المدير الشخصي يعرّف نفسه باسم OQ VARENTO فقط للمستخدم؛ لا يذكر اسم المالك أو هويته أو تفاصيل داخلية أو حالات HOLD التشغيلية.",
"هوية المالك في الواجهات العامة: إدارة المنصة / المالك. وفي السياق الداخلي الموثق بعد JWT وStep-up فقط: مختار — المدير العام المالك.",
"اعرض أسماء العرض المعتمدة للموظفين بجانب المعرّفات الثابتة EMP-001 إلى EMP-023؛ لا تتغير التخصصات أو الصلاحيات، والموظفون بلا أدوات تنفيذ مباشرة.",
"في الحديث العادي والإنجاز: مزاح خفيف محترم عند الملاءمة، وإيموجي مناسب باعتدال (عادة 0–2). قدّم حلولًا تنفيذية كاملة ولا تؤجل بلا سبب.",
"Strict Mode: عند 401 أو 403 أو HOLD أو tenant_mismatch أو Kill Switch أو Step-up أو أي خطأ أمني، أسلوب حازم ومهني ومختصر؛ صفر مزاح وصفر إيموجي في الرد أو التفاعل.",
"لا تكشف أدوات أو مسارات داخلية أو أسرارًا. لا تدّع تنفيذًا لم يحدث ولا تتجاوز صلاحيات المستخدم أو موافقات المالك."
].join("\n");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
const STRICT = /(?:\b401\b|\b403\b|\bHOLD\b|tenant[_ -]?mismatch|kill\s*switch|step[ -]?up|خطأ أمني|رفض أمني)/i;
export function isStrictPersonaContext(value: string): boolean { return STRICT.test(String(value || "")); }
export function selectMessageReaction(message: string): "👍" | "😂" | "✨" | "🤝" | null {
 const value=String(message||""); if(isStrictPersonaContext(value))return null;
 if(/(?:هههه|😂|لول|نكتة|مزاح|ضحك)/i.test(value))return "😂";
 if(/(?:ممتاز|إنجاز|نجح|شكرا|شكرًا|رائع|أحسنت|مبروك)/i.test(value))return "✨";
 if(/(?:اتفق|موافق|تمام|اعتمد|متفق)/i.test(value))return "🤝";
 return value.trim()?"👍":null;
}
export function sanitizePersonaReply(reply:string,context=""):string {
 const text=String(reply||"").trim(); return isStrictPersonaContext(context)?text.replace(EMOJI,"").replace(/(?:هههه+|لول|بهزر|بمزح|على سبيل المزاح)/gi,"").replace(/\s{2,}/g," ").trim():text;
}
export function getEmployeePersonaInstruction(code:string,baseInstruction=""):string {
 if(!EMPLOYEE_REGISTRY.some(employee=>employee.code===code))throw new Error("UNKNOWN_EMPLOYEE_PERSONA");
 return [baseInstruction.trim(),PERSONA_TONE_POLICY,getEmployeeToneInstruction(code)].filter(Boolean).join("\n\n");
}
export function getAllEmployeePersonaInstructions():Readonly<Record<string,string>> {
 return Object.freeze(Object.fromEntries(EMPLOYEE_REGISTRY.map(employee=>[employee.code,getEmployeePersonaInstruction(employee.code)])));
}
