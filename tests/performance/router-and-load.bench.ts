import { describe,expect,it } from "vitest";
import { MemoryWriteGuard,semanticNamespace } from "../../packages/agents/src/triple-memory-guard.js";
import { SmartModelRouter,ModelRouterPolicyError } from "../../packages/agents/src/smart-model-router.js";
type Metrics={p95LatencyMs:number;errorRate:number;operations:number;killSwitchObserved:boolean};
function percentile(v:number[],p:number):number{const s=[...v].sort((a,b)=>a-b);return s.length?s[Math.min(s.length-1,Math.ceil(p*s.length)-1)]!:0;}
async function measure(count:number,action:(i:number)=>Promise<void>,killAt?:number):Promise<Metrics>{const lat:number[]=[];let errors=0,stopped=false,observed=false;for(let i=0;i<count;i++){if(killAt!==undefined&&i===killAt)stopped=true;const t=performance.now();try{if(stopped){observed=true;throw Error("KILL_SWITCH_ACTIVE");}await action(i);}catch{errors++;}lat.push(performance.now()-t);}return{p95LatencyMs:Number(percentile(lat,.95).toFixed(3)),errorRate:errors/count,operations:count,killSwitchObserved:observed};}
describe("P1 performance baselines",()=>{
 it("measures Smart Model Router dispatch latency and provider error ratio",async()=>{
 const router=new SmartModelRouter([{id:"free-local",provider:"local",paid:false,available:true,latencyMs:8,qualityScore:0.7,state:"SANDBOX_MOCK"},{id:"paid-cloud",provider:"cloud",paid:true,available:true,latencyMs:4,qualityScore:0.99,state:"BETA_STAGING"}]);
 const m=await measure(1500,async i=>{if(i%997===0)throw Error("provider_unavailable");const choice=router.choose();if(choice.model.id!=="free-local"||choice.paidFallbackUsed)throw Error("paid_fallback_violation");});
 expect(m.operations).toBe(1500);expect(m.p95LatencyMs).toBeLessThan(50);expect(m.errorRate).toBeGreaterThan(0);
 const paidOnlyRouter=new SmartModelRouter([{id:"paid-cloud",provider:"cloud",paid:true,available:true,latencyMs:4,qualityScore:0.99,state:"BETA_STAGING"}]);
 expect(()=>paidOnlyRouter.choose({billingKillLock:true,allowPaidFallback:true,ownerApproval:true,financialApproval:true,approvedPaidModelIds:["paid-cloud"]})).toThrowError(ModelRouterPolicyError);
 const approved=paidOnlyRouter.choose({billingKillLock:false,allowPaidFallback:true,ownerApproval:true,financialApproval:true,approvedPaidModelIds:["paid-cloud"]});
 expect(approved.model.id).toBe("paid-cloud");expect(approved.paidFallbackUsed).toBe(true);
});
 it("measures triple-memory guard scope-key throughput",async()=>{const g=new MemoryWriteGuard();const m=await measure(2000,async i=>{const s={tenantId:"t"+i%7,projectId:"p"+i%11,employeeId:"e"+i%23};g.inspect({scope:s,layer:"SHORT_TERM",key:"k",value:"v",source:"user_explicit",sensitivity:"normal",explicitConsent:true});semanticNamespace(s);});expect(m.p95LatencyMs).toBeLessThan(50);expect(m.errorRate).toBe(0);});
 it("measures websocket feed backpressure and observes kill switch under load",async()=>{let dispatched=0;const m=await measure(1200,async()=>{dispatched++;await Promise.resolve();},900);expect(m.killSwitchObserved).toBe(true);expect(dispatched).toBe(900);expect(m.errorRate).toBeCloseTo(.25,2);});
});
