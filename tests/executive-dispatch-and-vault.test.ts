import { describe, expect, it } from "vitest";
import { dispatchExecutiveTask, integrationCircuitDecision, recordIntegrationFailure, recordIntegrationSuccess, type DispatchStore } from "../packages/agents/src/executive-dispatch";
import { chooseDeputy, DEPUTY_DISPATCHERS } from "../packages/agents/src/deputy-dispatchers";
import { readThroughLocalVaultBridge } from "../packages/security/src/local-vault-bridge";

function storeFixture() {
  const slots = new Set<string>(); const queue: unknown[] = []; const circuits = new Map<string,{failures:number;openUntil:number}>(); let neurons = 0;
  const store: DispatchStore = {
    async getTenantQueueDepth(tenantId) { return queue.filter((j:any)=>j.tenantId===tenantId).length; },
    async reserveTenantSlot({tenantId,idempotencyKey,maxQueueDepth}) { const key=tenantId+":"+idempotencyKey; if(slots.has(key))return "duplicate"; if(queue.filter((j:any)=>j.tenantId===tenantId).length>=maxQueueDepth)return "backpressure"; slots.add(key); return "reserved"; },
    async enqueue(job) { queue.push(job); },
    async releaseTenantSlot(tenantId,idempotencyKey) { slots.delete(tenantId+":"+idempotencyKey); },
    async getCircuitState(tenantId,integration) { return circuits.get(tenantId+":"+integration)||null; },
    async putCircuitState(tenantId,integration,state) { circuits.set(tenantId+":"+integration,state); },
    async reserveDailyNeurons(_tenantId,amount,dailyCap) { if(neurons+amount>dailyCap)return false; neurons+=amount; return true; },
  };
  return {store,queue};
}
describe("CEO stateless tenant dispatch and local vault",()=>{
 it("routes deputies deterministically across six departments without direct tools",()=>{\n  expect(DEPUTY_DISPATCHERS).toHaveLength(6);\n  expect(DEPUTY_DISPATCHERS.every(d=>d.directInternalTools.length===0&&d.tenantScoped)).toBe(true);\n  expect(chooseDeputy("production_content","request:123456789012")).toBe(chooseDeputy("production_content","request:123456789012"));\n });\n it("isolates tenant queue slots and makes retries idempotent",async()=>{
  const {store,queue}=storeFixture(); const base={projectId:"p1",idempotencyKey:"request:123456789012",jobType:"research",requestedBy:"owner-1",payload:{},estimatedNeurons:20,nowMs:1000};
  expect((await dispatchExecutiveTask({...base,verifiedTenantId:"tenant-a",verifiedActorId:"owner-1"},store)).status).toBe("QUEUED");
  expect((await dispatchExecutiveTask({...base,verifiedTenantId:"tenant-a",verifiedActorId:"owner-1"},store)).status).toBe("DUPLICATE");
  expect((await dispatchExecutiveTask({...base,idempotencyKey:"request:abcdefghijk",verifiedTenantId:"tenant-b",verifiedActorId:"owner-2"},store)).status).toBe("QUEUED");
  expect(queue).toHaveLength(2);
 });
 it("enforces migration 0020 concurrency and shared 8000 neuron budget",async()=>{
  const {store}=storeFixture(); const input={verifiedTenantId:"t",verifiedActorId:"o",projectId:"p",idempotencyKey:"request:123456789012",jobType:"x",payload:{},estimatedNeurons:10,nowMs:1};
  await expect(dispatchExecutiveTask(input,store,{maxParallelAgents:21,maxQueueDepth:2,dailyNeuronBudget:8000})).rejects.toThrow("MIGRATION_0020_PARALLELISM_BOUND");
  const {store:small}=storeFixture();
  expect((await dispatchExecutiveTask({...input,estimatedNeurons:8001},small)).status).toBe("BUDGET_HOLD");
 });
 it("opens tenant-scoped circuit breakers and degrades only the integration",async()=>{
  const {store}=storeFixture();
  await recordIntegrationFailure(store,"tenant-a","tts",1000,2,5000);
  expect(await integrationCircuitDecision(store,"tenant-a","tts",1001,2,5000)).toBe("ALLOW");
  await recordIntegrationFailure(store,"tenant-a","tts",1100,2,5000);
  expect(await integrationCircuitDecision(store,"tenant-a","tts",1200,2,5000)).toBe("DEGRADED");
  expect(await integrationCircuitDecision(store,"tenant-b","tts",1200,2,5000)).toBe("ALLOW");
  expect(await integrationCircuitDecision(store,"tenant-a","tts",7000,2,5000)).toBe("ALLOW");
  await recordIntegrationSuccess(store,"tenant-a","tts");
  expect(await integrationCircuitDecision(store,"tenant-a","tts",7001,2,5000)).toBe("ALLOW");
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
