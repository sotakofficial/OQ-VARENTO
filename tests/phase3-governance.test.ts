import { describe, expect, it, vi } from "vitest";
import { CircuitBreaker, TenantBulkhead, fastAck, safeHandoffPayload, nextTenantBatch } from "../packages/agents/src/ceo-resilience";
import { REFERENCE_STACK_REGISTRY, validateReferenceStackRegistry } from "../packages/agents/src/reference-stack-registry";
import { DevelopmentsRadar } from "../packages/agents/src/developments-radar";
import { TrainingQueue, type TrainingQueueRepository, type TrainingTask } from "../packages/agents/src/training-queue";
import { getEmployeeDisplayNameRecord } from "../packages/agents/src/employee-display-names";

describe("OQ VARENTO phase three governance", () => {
 it("keeps employee and CEO labels display-only and approved", () => {
  expect(getEmployeeDisplayNameRecord("EMP-009")).toMatchObject({display_name:"طارق",approvalStatus:"APPROVED",displayOnly:true});
  expect(getEmployeeDisplayNameRecord("ceo")).toMatchObject({display_name:"سراج",approvalStatus:"APPROVED",displayOnly:true});
 });
 it("keeps reference tools inert and covers 25 sectors", () => {
  expect(REFERENCE_STACK_REGISTRY.sectors).toHaveLength(25);
  expect(REFERENCE_STACK_REGISTRY.employees).toHaveLength(23);
  expect(REFERENCE_STACK_REGISTRY.tools.every(t=>t.status==="HOLD"&&t.execution==="DISABLED")).toBe(true);
  expect(validateReferenceStackRegistry()).toEqual([]);
 });
 it("radar applies allowlist and rate limit without network access", () => {
  let now=100;
  const radar=new DevelopmentsRadar([{host:"example.org",maxRequests:1,windowMs:1000,importance:5,employeeCode:"EMP-001",sector:"البحث والتحليل"}],()=>now);
  expect(radar.evaluate("https://blocked.example/x")).toBeNull();
  expect(radar.evaluate("https://example.org/a")).not.toBeNull();
  expect(radar.evaluate("https://example.org/b")).toBeNull();
  expect(radar.networkFetchEnabled).toBe(false);
 });
 it("enforces tenant-scoped training transitions and source verification", async()=>{
  const store=new Map<string,TrainingTask>();
  const audit=vi.fn();
  const repo:TrainingQueueRepository={
   get:async(t,id)=>store.get(t+":"+id)??null,
   put:async(task)=>{store.set(task.tenantId+":"+task.id,task)},
   appendAudit:async(event)=>{audit(event)},
  };
  store.set("tenant-a:task-1",{id:"task-1",tenantId:"tenant-a",sector:"البحث والتحليل",employeeCode:"EMP-001",state:"DRAFT",gate:0,sourceVerified:false,updatedAt:0});
  const queue=new TrainingQueue(repo,()=>10);
  await expect(queue.enterGate("tenant-b","task-1",1)).rejects.toThrow("TRAINING_TASK_NOT_FOUND");
  await queue.enterGate("tenant-a","task-1",1);
  await expect(queue.transition("tenant-a","task-1","CERTIFIED",false)).rejects.toThrow("UNVERIFIED_SOURCE");
  expect(audit).toHaveBeenCalledWith(expect.objectContaining({tenantId:"tenant-a",taskId:"task-1",reason:"UNVERIFIED_SOURCE_BLOCKED"}));
 });
 it("isolates tenant concurrency with bulkhead",async()=>{
  const gate= new Promise<void>(resolve=>setTimeout(resolve,20));
  const bulkhead=new TenantBulkhead(1);
  const running=bulkhead.run("tenant-a",()=>gate);
  await expect(bulkhead.run("tenant-a",async()=>1)).rejects.toThrow("BULKHEAD_FULL");
  await expect(bulkhead.run("tenant-b",async()=>2)).resolves.toBe(2);
  await running;
 });
 it("opens circuit breaker after threshold and supports fast ack",async()=>{
  const breaker=new CircuitBreaker(2,1000,()=>100);
  await expect(breaker.execute(async()=>{throw new Error("x")})).rejects.toThrow("x");
  await expect(breaker.execute(async()=>{throw new Error("x")})).rejects.toThrow("x");
  await expect(breaker.execute(async()=>1)).rejects.toThrow("CIRCUIT_OPEN");
  expect(fastAck({id:"q"})).toMatchObject({status:"ACCEPTED",durable:false});
 });
 it("redacts secret-bearing payloads before handoff",()=>{
  expect(safeHandoffPayload({message:"Bearer abcdefghijklmnop123456"})).toEqual({message:"[REDACTED_SECRET]"});
 });
 it("pages tenant work in batches of at most 100",()=>{
  const items=Array.from({length:205},(_,i)=>({tenantId:"t",id:String(i).padStart(3,"0")}));
  const first=nextTenantBatch(items,null,100);
  expect(first.items).toHaveLength(100);expect(first.nextCursor).not.toBeNull();
  const second=nextTenantBatch(items,first.nextCursor,100);
  expect(second.items).toHaveLength(100);
 });
});
