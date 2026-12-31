import type { PlaybookPack } from "./types";
export const resilienceAndLocalStudioPack: PlaybookPack = Object.freeze({
 id:"tenant-resilience-local-studio", version:"1.0.0",
 title:"Tenant-Isolated Executive Dispatch and Local Studio",
 purpose:"Stateless CEO orchestration with tenant-scoped dispatch, backpressure, idempotency, circuit breakers and local-only production drafts.",
 ownerRoles:["owner","executive_ceo"],
 learningObjectives:["Keep executive routing stateless across requests.","Isolate tenant queues, concurrency, idempotency and circuit state.","Degrade unverified integrations without interrupting core local drafts.","Prepare design, channel, partnership, offer and PWA assets locally.","Keep secrets out of non-owner contexts, logs, employee prompts and TTS."],
 workflow:["Authenticate and derive tenantId from verified server-side JWT claims.","Authorize the executive CEO orchestration request; employees never receive direct internal tools or credentials.","Reserve a tenant-scoped idempotency key and queue slot in durable storage.","Apply tenant backpressure and migration-0020 parallelism limits (1–20).","Reserve from the shared daily 8,000-neuron testing budget before enqueue.","Run local design, content, channel, partnership and offer preparation as drafts/previews only.","Route unverified TTS, reference, OAuth, publication and monetization adapters to HOLD/UNAVAILABLE.","Require owner approval for direct financial actions, production publication and binding contracts.","Write append-only audit metadata without secret values."],
 checks:[
  {id:"tenant-isolation",description:"Every queue, idempotency record and circuit breaker is tenant-scoped.",required:true},
  {id:"backpressure",description:"Queue saturation returns a bounded backpressure result.",required:true},
  {id:"idempotency",description:"Duplicate requests do not enqueue duplicate jobs.",required:true},
  {id:"migration-0020",description:"Configured parallelism never exceeds 20 without a separate migration.",required:true},
  {id:"daily-neuron-budget",description:"Daily shared test budget never exceeds 8,000 neurons.",required:true},
  {id:"secret-boundary",description:"Owner-only vault access requires verified JWT, Step-up and strict tenant match; TTS and employee forwarding are denied.",required:true},
  {id:"integration-holds",description:"Unverified integrations remain HOLD/UNAVAILABLE and do not block local drafts.",required:true}
 ],
 defaultMode:"sandbox", externalExecution:false, status:"HOLD",
});
