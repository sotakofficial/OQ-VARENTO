import type { EmployeeCode } from "./registry-23";
export type TrainingState = "DRAFT" | "IN_GATE" | "CERTIFIED" | "RETRY" | "RECERTIFICATION";
export interface TrainingTask {
  readonly id:string; readonly tenantId:string; readonly sector:string; readonly employeeCode:EmployeeCode;
  readonly state:TrainingState; readonly gate:number; readonly sourceVerified:boolean; readonly updatedAt:number;
}
export interface TrainingQueueRepository {
  get(tenantId:string,id:string):Promise<TrainingTask|null>;
  put(task:TrainingTask):Promise<void>;
  appendAudit(event:{tenantId:string;taskId:string;reason:string;at:number}):Promise<void>;
}
const ALLOWED:Readonly<Record<TrainingState,readonly TrainingState[]>>=Object.freeze({
 DRAFT:["IN_GATE"], IN_GATE:["CERTIFIED","RETRY","RECERTIFICATION"],
 CERTIFIED:["RECERTIFICATION"], RETRY:["IN_GATE","RECERTIFICATION"], RECERTIFICATION:["IN_GATE","CERTIFIED"],
});
export class TrainingQueue {
 constructor(private readonly repo:TrainingQueueRepository,private readonly now:()=>number=Date.now){}
 async transition(tenantId:string,id:string,next:TrainingState,sourceVerified:boolean):Promise<TrainingTask>{
  if(!tenantId)throw new Error("TENANT_REQUIRED");
  const current=await this.repo.get(tenantId,id);
  if(!current||current.tenantId!==tenantId)throw new Error("TRAINING_TASK_NOT_FOUND");
  if(!ALLOWED[current.state].includes(next))throw new Error("INVALID_TRAINING_TRANSITION");
  if(next==="CERTIFIED"&&!sourceVerified){
   await this.repo.appendAudit({tenantId,taskId:id,reason:"UNVERIFIED_SOURCE_BLOCKED",at:this.now()});
   throw new Error("UNVERIFIED_SOURCE");
  }
  const updated=Object.freeze({...current,state:next,sourceVerified,updatedAt:this.now()});
  await this.repo.put(updated);return updated;
 }
 async enterGate(tenantId:string,id:string,gate:number):Promise<TrainingTask>{
  if(!Number.isInteger(gate)||gate<1||gate>5)throw new Error("INVALID_GATE");
  const current=await this.repo.get(tenantId,id);if(!current||current.tenantId!==tenantId)throw new Error("TRAINING_TASK_NOT_FOUND");
  if(current.state!=="DRAFT"&&current.state!=="RETRY"&&current.state!=="RECERTIFICATION")throw new Error("INVALID_TRAINING_TRANSITION");
  const updated=Object.freeze({...current,state:"IN_GATE" as const,gate,updatedAt:this.now()});await this.repo.put(updated);return updated;
 }
}
