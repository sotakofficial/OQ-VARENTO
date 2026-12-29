import { describe, expect, it } from "vitest";
import { dispatchExecutiveTask, integrationCircuitDecision, recordIntegrationFailure, recordIntegrationSuccess, UNVERIFIED_INTEGRATION_STATES, type DispatchStore } from "../packages/agents/src/executive-dispatch";
import { chooseDeputy, DEPUTY_DISPATCHERS } from "../packages/agents/src/deputy-dispatchers";
import { readThroughLocalVaultBridge } from "../packages/security/src/local-vault-bridge";

function storeFixture() {
  const slots = new Set<string>(); const queue: any[] = []; const circuits = new Map<string,{failures:number;openUntil:number}>(); const budgets = new Map<string,number>();
  const store: DispatchStore = {
    async getTenantQueueDepth(tenantId) { return queue.filter((j:any)=>j.tenantId===tenantId).length; },
    async enqueue(job,policy) {
      const taskKey=job.tenantId+":"+job.taskId, idemKey=job.tenantId+":"+job.idempotencyKey;
      if(slots.has(taskKey)||slots.has(idemKey))return "duplicate";
      if(queue.filter((j:any)=>j.tenantId===job.tenantId).length>=policy.maxQueueDepth)return "backpressure";
      const budgetKey=job.tenantId+":"+job.createdAt.slice(0,10), reserved=budgets.get(budgetKey)||0;
      if(reserved+job.estimatedNeurons>policy.dailyNeuronBudget)return "budget_hold";
      slots.add(taskKey);slots.add(idemKey);budgets.set(budgetKey,reserved+job.estimatedNeurons);queue.push(job);return "queued";
    },
    async getCircuitState(tenantId,integration) { return circuits.get(tenantId+":"+integration)||null; },
    async putCircuitState(tenantId,integration,state) { circuits.set(tenantId+":"+integration,state); },
  };
  return {store,queue,budgets};
}
const base={tenantId:"tenant-a",requestedBy:"owner-a",taskId:"task-a",idempotencyKey:"request:123456789012",jobType:"research",estimatedNeurons:20,nowMs:1000};
describe("CEO durable dispatch contracts and local vault",()=>{
 it("routes deputies deterministically across six departments without direct tools",()=>{
  expect(DEPUTY_DISPATCHERS).toHaveLength(6);
  expect(DEPUTY_DISPATCHERS.every(d=>d.directInternalTools.length===0&&d.tenantScoped)).toBe(true);
  expect(chooseDeputy("production_content","request:123456789012")).toBe(chooseDeputy("production_content","request:123456789012"));
 });
 it("requires a taskId and persists the task reference in the dispatch job",async()=>{
  const {store,queue}=storeFixture();
  expect((await dispatchExecutiveTask(base,store)).status).toBe("QUEUED");
  expect(queue[0]).toMatchObject({tenantId:"tenant-a",taskId:"task-a",idempotencyKey:base.idempotencyKey});
  await expect(dispatchExecutiveTask({...base,taskId:""},store)).rejects.toThrow("VERIFIED_TENANT_ACTOR_AND_TASK_REQUIRED");
 });
 it("deduplicates by tenant plus task and by tenant plus idempotency key",async()=>{
  const {store,queue}=storeFixture();
  expect((await dispatchExecutiveTask(base,store)).status).toBe("QUEUED");
  expect((await dispatchExecutiveTask(base,store)).status).toBe("DUPLICATE");
  expect((await dispatchExecutiveTask({...base,taskId:"task-b"},store)).status).toBe("DUPLICATE");
  expect(queue).toHaveLength(1);
 });
 it("isolates equal task and idempotency identifiers across tenants",async()=>{
  const {store,queue}=storeFixture();
  expect((await dispatchExecutiveTask(base,store)).status).toBe("QUEUED");
  expect((await dispatchExecutiveTask({...base,tenantId:"tenant-b"},store)).status).toBe("QUEUED");
  expect(queue).toHaveLength(2);
 });
 it("returns BACKPRESSURE when the tenant queue reaches its configured depth",async()=>{
  const {store}=storeFixture();
  const policy={maxParallelAgents:3,maxQueueDepth:1,dailyNeuronBudget:8000};
  expect((await dispatchExecutiveTask(base,store,policy)).status).toBe("QUEUED");
  expect((await dispatchExecutiveTask({...base,taskId:"task-b",idempotencyKey:"request:abcdefghijk"},store,policy)).status).toBe("BACKPRESSURE");
 });
 it("returns BUDGET_HOLD without creating a queue row when the daily cap would be exceeded",async()=>{
  const {store,queue,budgets}=storeFixture();
  expect((await dispatchExecutiveTask({...base,estimatedNeurons:7990},store)).status).toBe("QUEUED");
  expect((await dispatchExecutiveTask({...base,taskId:"task-b",idempotencyKey:"request:abcdefghijk",estimatedNeurons:11},store)).status).toBe("BUDGET_HOLD");
  expect(queue).toHaveLength(1);expect([...budgets.values()]).toEqual([7990]);
 });
 it("enforces the migration 0020 max_parallel_agents range 1–20 and immutable daily cap",async()=>{
  const {store}=storeFixture();
  await expect(dispatchExecutiveTask(base,store,{maxParallelAgents:21,maxQueueDepth:10,dailyNeuronBudget:8000})).rejects.toThrow("MIGRATION_0020_PARALLELISM_BOUND");
  await expect(dispatchExecutiveTask(base,store,{maxParallelAgents:3,maxQueueDepth:10,dailyNeuronBudget:8001})).rejects.toThrow("DAILY_NEURON_CAP_MUST_REMAIN_8000");
 });
 it("persists tenant-scoped circuit state and leaves integrations on HOLD/UNAVAILABLE",async()=>{
  const {store}=storeFixture();
  await recordIntegrationFailure(store,"tenant-a","tts",1000,2,5000);
  await recordIntegrationFailure(store,"tenant-a","tts",1100,2,5000);
  expect(await integrationCircuitDecision(store,"tenant-a","tts",1200,2,5000)).toBe("DEGRADED");
  expect(await integrationCircuitDecision(store,"tenant-b","tts",1200,2,5000)).toBe("ALLOW");
  await recordIntegrationSuccess(store,"tenant-a","tts");
  expect(await integrationCircuitDecision(store,"tenant-a","tts",7000,2,5000)).toBe("ALLOW");
  expect(UNVERIFIED_INTEGRATION_STATES.tts).toBe("UNAVAILABLE");
  expect(UNVERIFIED_INTEGRATION_STATES.quran_hadith_references).toBe("UNAVAILABLE");
  expect(UNVERIFIED_INTEGRATION_STATES.external_oauth).toBe("UNAVAILABLE");
  expect(UNVERIFIED_INTEGRATION_STATES.automatic_publication).toBe("HOLD");
  expect(UNVERIFIED_INTEGRATION_STATES.direct_monetization).toBe("HOLD");
 });
 it("never delivers vault data without owner JWT, Step-up and exact tenant match; forbids TTS",async()=>{
  let delivered=""; const audit:any[]=[]; let reads=0;
  const vault={async readEncryptedSecret(){reads++;return "local-test-secret"}};
  const sink={async append(e:any){audit.push(e)}};
  const delivery={async deliverLocally(v:string){delivered=v}};
  const valid={verified:true as const,role:"owner" as const,userId:"owner-1",tenantId:"tenant-a",bearerJwtVerified:true as const,stepUpVerified:true as const,stepUpExpiresAtMs:5000};
  expect((await readThroughLocalVaultBridge({context:valid,expectedTenantId:"tenant-a",secretRef:"github-token",nowMs:1000},vault,sink,delivery)).status).toBe("DELIVERED_TO_OWNER_LOCAL_SESSION");
  expect(delivered).toBe("local-test-secret"); expect(audit.every(x=>x.valuesRecorded===false&&!JSON.stringify(x).includes("local-test-secret"))).toBe(true);
  expect((await readThroughLocalVaultBridge({context:valid,expectedTenantId:"tenant-b",secretRef:"github-token",nowMs:1000},vault,sink,delivery)).status).toBe("DENY_403_HOLD");
  expect((await readThroughLocalVaultBridge({context:valid,expectedTenantId:"tenant-a",secretRef:"github-token",nowMs:1000,ttsRequested:true},vault,sink,delivery)).status).toBe("DENY_403_HOLD");
  expect(reads).toBe(1);
 });
});
