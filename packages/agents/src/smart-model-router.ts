export type ModelFeatureState="LIVE"|"SANDBOX_MOCK"|"BETA_STAGING"|"LOCKED";
export interface ModelCandidate { id:string; provider:string; paid:boolean; available:boolean; latencyMs:number; qualityScore:number; state:ModelFeatureState; }
export interface RouterPolicy { billingKillLock?:boolean; allowPaidFallback?:boolean; approvedPaidModelIds?:readonly string[]; ownerApproval?:boolean; financialApproval?:boolean; }
export interface ModelDecision { model:ModelCandidate; state:ModelFeatureState; reason:"FREE_MODEL_SELECTED"|"PAID_EXPLICITLY_APPROVED"; paidFallbackUsed:boolean; }
export class ModelRouterPolicyError extends Error { constructor(readonly code:string){super(code);this.name="ModelRouterPolicyError";} }
export class SmartModelRouter {
 constructor(private readonly candidates:readonly ModelCandidate[]){}
 choose(policy:RouterPolicy={}):ModelDecision {
  const billingLocked=policy.billingKillLock!==false;
  const paidFallbackAllowed=policy.allowPaidFallback===true;
  const free=this.candidates.filter(m=>m.available&&!m.paid&&m.state!=="LOCKED").sort((a,b)=>a.latencyMs-b.latencyMs||b.qualityScore-a.qualityScore);
  if(free.length)return{model:free[0]!,state:free[0]!.state,reason:"FREE_MODEL_SELECTED",paidFallbackUsed:false};
  if(billingLocked||!paidFallbackAllowed||policy.ownerApproval!==true||policy.financialApproval!==true)throw new ModelRouterPolicyError("PAID_FALLBACK_LOCKED");
  const approved=new Set(policy.approvedPaidModelIds??[]);
  const paid=this.candidates.filter(m=>m.available&&m.paid&&m.state!=="LOCKED"&&approved.has(m.id)).sort((a,b)=>a.latencyMs-b.latencyMs||b.qualityScore-a.qualityScore);
  if(!paid.length)throw new ModelRouterPolicyError("NO_EXPLICITLY_APPROVED_PAID_MODEL");
  return{model:paid[0]!,state:paid[0]!.state,reason:"PAID_EXPLICITLY_APPROVED",paidFallbackUsed:true};
 }
}
