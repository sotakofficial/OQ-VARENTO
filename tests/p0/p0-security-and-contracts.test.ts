import {describe,it,expect} from "vitest";
import {assertApiPathForRole,API_V1} from "../../packages/sdk/src/api-contracts";
import {MobileAuthClient,MemoryMobileStore} from "../../packages/sdk/src/mobile-auth-client";
import {billingKillLockEnabled,paidFallbackAllowed,assertBillingPolicy} from "../../cloudflare/src/middleware/policy-and-auth";
import {hmacApprovalPayload,validateSignedApprovalRecord,verifyApprovalSignature} from "../../cloudflare/src/routes/owner-approvals";
import {authenticateRequest,type P0Env} from "../../cloudflare/src/middleware/policy-and-auth";
import {handleOwnerKillSwitch} from "../../cloudflare/src/routes/owner-kill-switch";
import {handleP0Request} from "../../cloudflare/src/p0-router";
describe("P0 API contract and client isolation",()=>{
 it("blocks every owner API path from user SDK",()=>{expect(()=>assertApiPathForRole("user",API_V1.owner.killSwitch)).toThrow("USER_OWNER_ROUTE_FORBIDDEN");expect(()=>assertApiPathForRole("user","/api/v1/owner/security/scan")).toThrow();});
 it("restricts owner SDK to owner namespace",()=>{expect(()=>assertApiPathForRole("owner",API_V1.user.conversations)).toThrow("OWNER_ROUTE_REQUIRED");});
 it("does not accept text-only sandbox 2FA",async()=>{const c=new MobileAuthClient({role:"owner",storage:new MemoryMobileStore()});await c.establishSandboxSession("owner");await expect(c.verifyStepUp({kind:"totp",code:"123456"})).rejects.toMatchObject({code:"LIVE_2FA_REQUIRED"});});
});
describe("P0 financial deny-by-default",()=>{
 it("defaults billing lock on and paid fallback off",()=>{expect(billingKillLockEnabled({})).toBe(true);expect(paidFallbackAllowed({})).toBe(false);});
 it("rejects checkout, payment writes and paid provider activation even when env flags are unsafe",()=>{const unsafe={BILLING_KILL_LOCK:"false",ALLOW_PAID_FALLBACK:"true"};expect(()=>assertBillingPolicy("/api/checkout",unsafe)).toThrow("PAID_PATH_LOCKED");expect(()=>assertBillingPolicy("/api/payments/create",unsafe,"POST")).toThrow("BILLING_KILL_LOCK");expect(()=>assertBillingPolicy("/api/provider/activate",unsafe,"POST")).toThrow("PAID_PATH_LOCKED");expect(()=>assertBillingPolicy("/api/v1/owner/policies/billing-lock",unsafe,"POST")).not.toThrow();});
});
describe("P0 signed approvals and emergency stop contracts",()=>{
 it("rejects an invalid HMAC-SHA256 signature",async()=>{const key="k".repeat(40),payload="canonical";const good=await hmacApprovalPayload(payload,key);const signature=btoa(String.fromCharCode(...good));expect(await verifyApprovalSignature(payload,signature,key)).toBe(true);expect(await verifyApprovalSignature(payload+"x",signature,key)).toBe(false);});
 it("rejects expired signed approvals",()=>{expect(validateSignedApprovalRecord({expires_at:"2020-01-01T00:00:00Z",commit_sha:"a".repeat(40),nonce:"a".repeat(32)},Date.now())).toBe("APPROVAL_EXPIRED");});
 it("rejects replayed signed approvals",()=>{expect(validateSignedApprovalRecord({used_at:"2026-01-01T00:00:00Z",expires_at:"2030-01-01T00:00:00Z",commit_sha:"a".repeat(40),nonce:"a".repeat(32)})).toBe("APPROVAL_REPLAY_OR_ALREADY_DECIDED");});
 it("exposes one canonical global kill switch route",()=>{expect(API_V1.owner.killSwitch).toBe("/api/v1/owner/kill-switch");});
 it("blocks legacy Worker tool dispatch while the D1 global stop is active",async()=>{
  const env={DB:{prepare(){return {bind(){return this;},async first(){return {value_json:'{"enabled":true}'}}}}}} as never;
  const response=await handleP0Request(new Request("https://example.test/api/owner/tasks/run-next",{method:"POST"}),env);
  expect(response?.status).toBe(423);
  expect(await response?.json()).toMatchObject({code:"P0_GLOBAL_STOP"});
  const readResponse=await handleP0Request(new Request("https://example.test/api/user/chat",{method:"GET"}),env);
  expect(readResponse).toBeNull();
 });
});

describe("P0 server-side session and emergency stop integration",()=>{
 it("rejects a user-issued JWT at the owner authentication boundary",async()=>{
  const encode=(v:unknown)=>btoa(JSON.stringify(v)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/g,"");
  const token=encode({alg:"RS256",kid:"kid-1"})+"."+encode({iss:"oq-user-auth",aud:"oq-user-apps",sub:"user-1",tenant_id:"tenant-1",jti:"j1",iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+300})+".invalid";
  const env={AUTH_JWKS:"{}",DB:{} as never} as unknown as P0Env;
  await expect(authenticateRequest(new Request("https://example.test/api/v1/owner/kill-switch",{headers:{Authorization:"Bearer "+token}}),env,"owner")).rejects.toThrow("JWT_SCOPE_MISMATCH");
 });
 it("activates the D1 global kill switch and cancels queued/running work",async()=>{
  const statements:string[]=[];let kvValue="false";
  const db={
   prepare(sql:string){const statement={sql,params:[] as unknown[],bind(...values:unknown[]){this.params=values;return this;},async first(){
    if(sql.includes("FROM auth_sessions"))return {id:"session-1",tenant_id:"tenant-1",issuer:"oq-owner-auth",audience:"oq-owner-apps",expires_at:new Date(Date.now()+3600000).toISOString(),user_id:"owner-1",role:"owner"};
    if(sql.includes("FROM tenant_memberships"))return {role:"owner"};
    if(sql.includes("FROM auth_trust_policies"))return {issuer:"oq-owner-auth",audience:"oq-owner-apps",enabled:1,allowed_algorithms_json:'["RS256"]',max_token_age_seconds:900,clock_skew_seconds:60};
    if(sql.includes("FROM owner_step_up_sessions"))return {expires_at:new Date(Date.now()+300000).toISOString()};
    return null;
   },async run(){return {meta:{changes:1}};},async all(){return {results:[]};}};return statement;},
   async batch(items:{sql:string}[]){statements.push(...items.map(x=>x.sql));return [];}
  };
  const env={DB:db,AUTH_JWKS:"{}",TOTP_ENCRYPTION_KEY:"A".repeat(43),REPOSITORY_APPROVAL_HMAC_KEY:"K".repeat(40),APP_ORIGIN:"https://example.test",WEBAUTHN_RP_ID:"example.test",GLOBAL_KILL_SWITCH:{async put(_k:string,v:string){kvValue=v;},async delete(){kvValue="false";}}} as unknown as P0Env;
  const token="a".repeat(64);
  const request=new Request("https://example.test/api/v1/owner/kill-switch",{method:"POST",headers:{"Content-Type":"application/json",Cookie:"__Host-oqv_stage_session="+token},body:JSON.stringify({enabled:true})});
  const response=await handleOwnerKillSwitch(request,env);const body=await response.json() as {enabled:boolean};
  expect(response.status).toBe(200);expect(body.enabled).toBe(true);expect(kvValue).toBe("true");
  expect(statements.some(x=>x.includes("UPDATE agent_jobs SET status='cancelled'"))).toBe(true);
  expect(statements.some(x=>x.includes("UPDATE tasks SET status='cancelled'"))).toBe(true);
 });
});

it("binds user conversation reads to the authenticated tenant and user", async () => {
  const calls: Array<{sql:string; params:unknown[]}> = [];
  const token = "a".repeat(64);
  const db = { prepare(sql:string) {
    const call = {sql, params:[] as unknown[]};
    const statement = { bind(...values:unknown[]) { call.params = values; return statement; },
      async first() {
        if (sql.includes("FROM system_settings")) return {value_json:"{\"enabled\":false}"};
        if (sql.includes("FROM auth_sessions")) return {id:"s1",user_id:"u1",tenant_id:"t1",issuer:"oq-user-auth",audience:"oq-user-apps",expires_at:new Date(Date.now()+3600000).toISOString(),role:"member"};
        if (sql.includes("FROM tenant_memberships")) return {role:"member"};
        if (sql.includes("FROM user_conversations")) return null;
        return null;
      },
      async all() { return {results:[{id:"owned-conversation"}]}; },
      async run() { return {meta:{changes:1}}; }
    };
    calls.push(call); return statement;
  }};
  const env = {DB:db,AUTH_JWKS:"{}",TOTP_ENCRYPTION_KEY:"A".repeat(43),REPOSITORY_APPROVAL_HMAC_KEY:"K".repeat(40),APP_ORIGIN:"https://example.test",WEBAUTHN_RP_ID:"example.test"} as unknown as P0Env;
  const response = await handleP0Request(new Request("https://example.test/api/v1/user/conversations",{headers:{Cookie:"__Host-oqv_user_session="+token}}),env);
  expect(response?.status).toBe(200);
  const query = calls.find(x => x.sql.includes("FROM user_conversations"));
  expect(query?.params).toEqual(["t1","u1"]);
  const foreign = await handleP0Request(new Request("https://example.test/api/v1/user/conversations/deadbeefdeadbeef/messages",{headers:{Cookie:"__Host-oqv_user_session="+token}}),env);
  expect(foreign?.status).toBe(404);
});
