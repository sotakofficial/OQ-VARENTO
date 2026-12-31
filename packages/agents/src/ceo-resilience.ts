import { redactNonOwnerPayload } from "./owner-disclosure-policy";
export class CircuitBreaker {
 private failures=0;private openedAt=0;
 constructor(private readonly threshold=3,private readonly resetAfterMs=30_000,private readonly now:()=>number=Date.now){}
 get state():"CLOSED"|"OPEN"|"HALF_OPEN"{return this.openedAt===0?"CLOSED":this.now()-this.openedAt>=this.resetAfterMs?"HALF_OPEN":"OPEN";}
 async execute<T>(operation:()=>Promise<T>):Promise<T>{
  if(this.state==="OPEN")throw new Error("CIRCUIT_OPEN");
  try{const value=await operation();this.failures=0;this.openedAt=0;return value}
  catch(error){this.failures++;if(this.failures>=this.threshold)this.openedAt=this.now()||1;throw error}
 }
}
export class TenantBulkhead {
 private readonly active=new Map<string,number>();
 constructor(private readonly maxPerTenant=2){}
 async run<T>(tenantId:string,operation:()=>Promise<T>):Promise<T>{
  if(!tenantId)throw new Error("TENANT_REQUIRED");
  const count=this.active.get(tenantId)??0;if(count>=this.maxPerTenant)throw new Error("BULKHEAD_FULL");
  this.active.set(tenantId,count+1);
  try{return await operation()}finally{const next=(this.active.get(tenantId)??1)-1;if(next===0)this.active.delete(tenantId);else this.active.set(tenantId,next)}
 }
}
export function fastAck<T>(accepted:T):Readonly<{status:"ACCEPTED";accepted:T;durable:false}>{return Object.freeze({status:"ACCEPTED",accepted,durable:false})}
export function safeHandoffPayload<T>(payload:T):T{return redactNonOwnerPayload(payload)}
export function nextTenantBatch<T extends {tenantId:string;id:string}>(items:readonly T[],cursor:string|null,limit=100):Readonly<{items:readonly T[];nextCursor:string|null}>{
 const sorted=[...items].sort((a,b)=>a.tenantId.localeCompare(b.tenantId)||a.id.localeCompare(b.id));
 const start=cursor?Math.max(0,sorted.findIndex(x=>`${x.tenantId}:${x.id}`===cursor)+1):0;
 const batch=sorted.slice(start,start+Math.min(100,Math.max(1,limit)));
 const last=batch[batch.length-1];return Object.freeze({items:Object.freeze(batch),nextCursor:start+batch.length<sorted.length&&last?`${last.tenantId}:${last.id}`:null});
}
