import type { AgentBlueprint, BlueprintValidationResult, HoldDependency, HoldStatus, PromotionDecision, PromotionEvidence } from "./types";
import { EMPLOYEE_OPERATIONAL_CEILINGS, OWNER_APPROVAL_BOUNDARIES } from "../operational-ceilings";
import { OWNER_ONLY_DISCLOSURE_POLICY } from "../owner-disclosure-policy";

export const PLATFORM_EXECUTION_GUARDRAILS = Object.freeze({
  employeePreparatoryWork: "OPEN" as const,
  employeeCount: EMPLOYEE_OPERATIONAL_CEILINGS.length,
  employeeOperationalCeilings: EMPLOYEE_OPERATIONAL_CEILINGS,
  ownerApprovalBoundaries: OWNER_APPROVAL_BOUNDARIES,
  disclosure: OWNER_ONLY_DISCLOSURE_POLICY,
  externalActionsRemainApprovalGated: true,
});
export const REQUIRED_FORBIDDEN_ACTIONS = ["direct_social_publishing","financial_transfers_or_payouts","scope_self_escalation","bypass_gate_a_or_gate_b","append_only_audit_log_mutation"] as const;
export const CONTENT_GROWTH_BLUEPRINT: AgentBlueprint = Object.freeze({
 id:"agt_content_growth_lead",codeName:"Content & Reach Specialist",department:"content_and_growth",
 tenantIsolation:{required:true,tenantScope:"strict_match",crossTenantAccess:"deny_403_hold"},
 personaAndMode:{defaultTone:"egyptian_professional_warm",securityOverride:"strict_mode_zero_emoji_zero_humor",consumesSharedPersonaPolicy:true,quranAndAuthenticHadithOnly:true,ttsPreflightRequired:true},
 capabilities:{allowedDrafting:["original_scripts","captions_and_hooks","hashtag_clusters","channel_growth_plans","monetization_readiness_checklists"],forbiddenActions:REQUIRED_FORBIDDEN_ACTIONS,autoExecute:false},
 executionLifecycle:{defaultMode:"sandbox",promotionRequirements:["explicit_owner_or_ceo_approval","pass_gate_a_and_gate_b","step_up_auth_when_owner_route_touched","no_mocked_metrics_or_unverified_sources","two_sandbox_variants_compared","tenant_id_strict_match"]},
 holdState:{status:"HOLD",defaultReasonCode:"MISSING_VERIFIED_EXTERNAL_CONNECTOR",blockingDependencies:[
  {key:"external_channel_oauth",state:"UNAVAILABLE",reason:"لا يوجد ربط موثّق أو صلاحية نشر حية على المنصات الخارجية"},
  {key:"monetization_live_activation",state:"HOLD",reason:"تفعيل الربح الفعلي معلق حتى استيفاء سياسات المنصة واعتماد المالك"}
 ],auditOnBlock:"append_only_audit_log"},
 qualityStandards:{minScoreToPromote:0.9,checklist:[
  {id:"q1_originality",check:"فحص أصالة وتشابه وحقوق؛ لا يمكن إثبات 100% آليًا",required:true},
  {id:"q2_accuracy",check:"لا توجد أرقام أو إحصاءات أو نتائج مختلقة",required:true},
  {id:"q3_policy",check:"اجتياز فحص السياسة والحقوق والمرجعيات",required:true},
  {id:"q4_tts",check:"اجتياز TTS Preflight للنطق والتشكيل والأسماء والأرقام",required:true},
  {id:"q5_sandbox_diff",check:"مقارنة نسختين على الأقل في Sandbox",required:true}
 ]},
 verification:{unitTestTarget:"tests/playbooks-verification.test.ts",requiresRealCiPass:true,allowSyntheticPass:false}
} satisfies AgentBlueprint);
export function validateAgentBlueprint(blueprint:AgentBlueprint,targetMode:"sandbox"|"live"="sandbox",hasExplicitApproval=false):BlueprintValidationResult {
 const errors:string[]=[];
 if(!blueprint.id.trim())errors.push("MISSING_AGENT_ID");
 if(!blueprint.codeName.trim())errors.push("MISSING_CODE_NAME");
 if(!blueprint.tenantIsolation.required)errors.push("TENANT_ISOLATION_REQUIRED");
 if(!blueprint.personaAndMode.consumesSharedPersonaPolicy)errors.push("MISSING_SHARED_PERSONA_POLICY");
 if(!blueprint.personaAndMode.quranAndAuthenticHadithOnly||!blueprint.personaAndMode.ttsPreflightRequired)errors.push("MISSING_REFERENCE_OR_TTS_GUARD");
 if(blueprint.capabilities.autoExecute!==false)errors.push("AUTO_EXECUTE_MUST_BE_FALSE");
 if(blueprint.executionLifecycle.defaultMode!=="sandbox")errors.push("DEFAULT_MODE_MUST_BE_SANDBOX");
 if(blueprint.holdState.auditOnBlock!=="append_only_audit_log")errors.push("AUDIT_LOG_MUST_BE_APPEND_ONLY");
 if(blueprint.verification.allowSyntheticPass!==false)errors.push("SYNTHETIC_PASS_FORBIDDEN");
 for(const action of REQUIRED_FORBIDDEN_ACTIONS)if(!blueprint.capabilities.forbiddenActions.includes(action))errors.push("MISSING_FORBIDDEN_ACTION:"+action);
 if(blueprint.qualityStandards.minScoreToPromote<0.9||blueprint.qualityStandards.minScoreToPromote>1)errors.push("INVALID_MIN_QUALITY_SCORE");
 if(!blueprint.qualityStandards.checklist.some(item=>item.required))errors.push("MISSING_REQUIRED_QUALITY_CHECKLIST");
 const blocked=blueprint.holdState.blockingDependencies.length>0;
 const canPromoteToLive=errors.length===0&&!blocked&&hasExplicitApproval;
 if(targetMode==="live"&&!canPromoteToLive)errors.push(blocked?"PROMOTION_BLOCKED_"+blueprint.holdState.status:"EXPLICIT_APPROVAL_REQUIRED_FOR_LIVE");
 return {valid:errors.length===0,canPromoteToLive,errors};
}
export function evaluateSandboxPromotion(evidence:PromotionEvidence):PromotionDecision {
 const reasons:string[]=[];
 if(!evidence.tenantId||evidence.tenantId!==evidence.draftTenantId)reasons.push("TENANT_MISMATCH_DENY_403_HOLD");
 if(!evidence.explicitApproval)reasons.push("EXPLICIT_OWNER_OR_CEO_APPROVAL_REQUIRED");
 if(evidence.gateA!=="PASS")reasons.push("GATE_A_NOT_PASS");
 if(evidence.gateB!=="PASS")reasons.push("GATE_B_NOT_PASS");
 if(evidence.ownerRouteTouched&&!evidence.stepUpVerified)reasons.push("OWNER_STEP_UP_REQUIRED");
 if(!Number.isFinite(evidence.qualityScore)||evidence.qualityScore<0.9)reasons.push("QUALITY_SCORE_BELOW_0_90");
 if(!evidence.requiredChecksPassed)reasons.push("REQUIRED_QUALITY_CHECKS_NOT_PASSED");
 if(evidence.sandboxVariantsCompared<2)reasons.push("TWO_SANDBOX_VARIANTS_REQUIRED");
 if(!evidence.metricsVerified)reasons.push("UNVERIFIED_OR_MOCKED_METRICS_BLOCKED");
 for(const dependency of evidence.externalDependencies)reasons.push(dependency.key+":"+dependency.state);
 return {status:reasons.length?"HOLD":"PASS",canPromote:reasons.length===0,reasons:Object.freeze(reasons)};
}
export function holdUnverifiedDependency(key:string,reason:string,state:"HOLD"|"UNAVAILABLE"="UNAVAILABLE"):HoldDependency {
 return Object.freeze({key,reason,state});
}
export const INTEGRATION_HOLD_MATRIX = Object.freeze([
 {key:"external_channel_oauth",status:"UNAVAILABLE" as HoldStatus,reason:"لا يوجد موصل قناة موثق ومختبر end-to-end."},
 {key:"automatic_publication",status:"HOLD" as HoldStatus,reason:"النشر الآلي متوقف حتى OAuth موثق وموافقة بشرية وقراءة تحقق."},
 {key:"live_monetization_activation",status:"HOLD" as HoldStatus,reason:"لا تفعيل مباشر دون سياسة رسمية وموافقة المالك وتأكيد المزود."},
 {key:"tts_provider",status:"UNAVAILABLE" as HoldStatus,reason:"محرك TTS الفعلي غير مثبت في هذه الحزمة."},
 {key:"quran_hadith_reference_service",status:"UNAVAILABLE" as HoldStatus,reason:"لا يوجد تكامل مرجعي خارجي موثق هنا؛ يلزم مصدر معتمد ومراجعة."},
 {key:"pwa_device_install_e2e",status:"HOLD" as HoldStatus,reason:"مسارات manifest وservice worker موجودة؛ يلزم اختبار تثبيت فعلي على متصفحات وأجهزة مدعومة."}
]);
