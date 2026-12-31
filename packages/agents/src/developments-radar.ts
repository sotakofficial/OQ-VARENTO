import type { EmployeeCode } from "./registry-23";
export interface RadarRule { readonly host:string; readonly maxRequests:number; readonly windowMs:number; readonly importance:number; readonly employeeCode:EmployeeCode; readonly sector:string; }
export interface RadarHit { readonly url:string; readonly host:string; readonly importance:number; readonly employeeCode:EmployeeCode; readonly trainingTask:string; }
export class DevelopmentsRadar {
 private readonly hits=new Map<string,{count:number;windowStart:number}>();
 constructor(private readonly allowlist:readonly RadarRule[],private readonly now:()=>number=Date.now,private readonly onTraining?:(hit:RadarHit)=>void){}
 evaluate(url:string):RadarHit|null{
  let parsed:URL;try{parsed=new URL(url)}catch{return null}
  const rule=this.allowlist.find(r=>r.host.toLowerCase()===parsed.hostname.toLowerCase());
  if(!rule)return null;
  const now=this.now(), prior=this.hits.get(rule.host);
  const state=!prior||now-prior.windowStart>=rule.windowMs?{count:0,windowStart:now}:prior;
  if(state.count>=rule.maxRequests)return null;
  state.count++;this.hits.set(rule.host,state);
  const hit=Object.freeze({url:parsed.toString(),host:rule.host,importance:rule.importance,employeeCode:rule.employeeCode,trainingTask:`RADAR:${rule.sector}:${rule.host}`});
  this.onTraining?.(hit);return hit;
 }
 /** Network access is intentionally not implemented; callers may only evaluate supplied URLs. */
 readonly networkFetchEnabled=false;
}
