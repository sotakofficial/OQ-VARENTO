import { API_V1, assertApiPathForRole, type OwnerTwoFactorProof } from "./api-contracts";
export type MobileFeatureStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export type MobileRole = "user" | "owner";
export type MobileEnvironment = "LIVE" | "SANDBOX_MOCK";
export type UserScope = Readonly<{ role:"user"; issuer:"oq-user-auth"; audience:"oq-user-apps"; storageNamespace:"oq:user:" }>;
export type OwnerScope = Readonly<{ role:"owner"; issuer:"oq-owner-auth"; audience:"oq-owner-apps"; storageNamespace:"oq:owner:" }>;
export type MobileScope = UserScope | OwnerScope;
export interface MobileSession {
  accessToken:string; refreshToken?:string; issuer:MobileScope["issuer"]; audience:MobileScope["audience"];
  subject:string; expiresAt:string; mfaVerified:boolean; stepUpVerifiedUntil?:string;
}
export interface MobileKeyValueStore { getItem(key:string):Promise<string|null>; setItem(key:string,value:string):Promise<void>; removeItem(key:string):Promise<void>; }
export interface MobileHttpRequest { method:"GET"|"POST"|"PATCH"|"DELETE"; path:string; headers:Readonly<Record<string,string>>; body?:string; }
export interface MobileHttpResponse { status:number; body:unknown; }
export type MobileTransport=(request:MobileHttpRequest)=>Promise<MobileHttpResponse>;
export interface MobileAuthOptions { role:MobileRole; storage:MobileKeyValueStore; transport?:MobileTransport; now?:()=>number; }
export class MobileAuthError extends Error { constructor(public readonly code:string,message:string){super(message);this.name="MobileAuthError";} }
const USER_SCOPE:UserScope=Object.freeze({role:"user",issuer:"oq-user-auth",audience:"oq-user-apps",storageNamespace:"oq:user:"});
const OWNER_SCOPE:OwnerScope=Object.freeze({role:"owner",issuer:"oq-owner-auth",audience:"oq-owner-apps",storageNamespace:"oq:owner:"});
function parseSession(raw:string|null):MobileSession|null { if(!raw)return null;try{const v=JSON.parse(raw) as MobileSession;return v.accessToken&&v.subject&&v.expiresAt?v:null;}catch{return null;} }
export class MobileAuthClient {
  readonly scope:MobileScope; readonly environment:MobileEnvironment; private readonly now:()=>number;
  private readonly sessionKey:string; private session:MobileSession|null=null;
  constructor(private readonly options:MobileAuthOptions){this.scope=options.role==="owner"?OWNER_SCOPE:USER_SCOPE;this.environment=options.transport?"LIVE":"SANDBOX_MOCK";this.now=options.now??Date.now;this.sessionKey=this.scope.storageNamespace+"session:v1";}
  async restoreSession():Promise<MobileSession|null>{const s=parseSession(await this.options.storage.getItem(this.sessionKey));if(!s){this.session=null;return null;}this.assertScope(s);if(Date.parse(s.expiresAt)<=this.now()){await this.clearSession();return null;}this.session=s;return s;}
  async establishSandboxSession(subject:string):Promise<MobileSession>{if(this.options.transport)throw new MobileAuthError("LIVE_AUTH_REQUIRED","Sandbox sessions are unavailable when a backend transport is configured.");if(!subject.trim())throw new MobileAuthError("SUBJECT_REQUIRED","A subject is required.");const s:MobileSession={accessToken:"sandbox."+this.scope.role+"."+subject.trim(),issuer:this.scope.issuer,audience:this.scope.audience,subject:subject.trim(),expiresAt:new Date(this.now()+3600000).toISOString(),mfaVerified:false};this.session=s;await this.options.storage.setItem(this.sessionKey,JSON.stringify(s));return s;}
  async acceptSession(s:MobileSession):Promise<void>{this.assertScope(s);if(Date.parse(s.expiresAt)<=this.now())throw new MobileAuthError("SESSION_EXPIRED","Session expired.");if(!this.options.transport&&!s.accessToken.startsWith("sandbox."))throw new MobileAuthError("LIVE_TRANSPORT_REQUIRED","A live token cannot be accepted without a live transport.");this.session=s;await this.options.storage.setItem(this.sessionKey,JSON.stringify(s));}
  async clearSession():Promise<void>{this.session=null;await this.options.storage.removeItem(this.sessionKey);}
  async request<T>(method:MobileHttpRequest["method"],path:string,body?:unknown):Promise<{status:MobileFeatureStatus;data:T}>{try{assertApiPathForRole(this.scope.role,path);}catch(e){throw new MobileAuthError(String((e as Error).message),"API route is outside this application's role boundary.");}
    const s=await this.requireSession();if(this.scope.role==="owner"&&method!=="GET"&&this.requiresStepUp(path))this.assertStepUp(s);
    if(!this.options.transport)return {status:"SANDBOX_MOCK",data:this.mockResponse<T>(method,path,body)};
    const r=await this.options.transport({method,path,headers:{Authorization:"Bearer "+s.accessToken,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
    if(r.status<200||r.status>=300)throw new MobileAuthError("API_REQUEST_FAILED","API request failed with status "+r.status+".");return {status:"LIVE",data:r.body as T};
  }
  async verifyStepUp(proof:OwnerTwoFactorProof):Promise<void>{if(this.scope.role!=="owner")throw new MobileAuthError("OWNER_ONLY","Step-up is owner-only.");if(!this.options.transport)throw new MobileAuthError("LIVE_2FA_REQUIRED","A sandbox proof cannot establish owner 2FA.");const s=await this.requireSession();const r=await this.options.transport({method:"POST",path:API_V1.owner.stepUp,headers:{Authorization:"Bearer "+s.accessToken,"Content-Type":"application/json"},body:JSON.stringify(proof)});if(r.status<200||r.status>=300)throw new MobileAuthError("STEP_UP_REJECTED","Server rejected the second factor.");const x=r.body as {stepUpVerifiedUntil:string};if(!x.stepUpVerifiedUntil||Date.parse(x.stepUpVerifiedUntil)<=this.now())throw new MobileAuthError("STEP_UP_INVALID_RESPONSE","Server did not return a valid step-up expiry.");const updated={...s,mfaVerified:true,stepUpVerifiedUntil:x.stepUpVerifiedUntil};this.session=updated;await this.options.storage.setItem(this.sessionKey,JSON.stringify(updated));}
  private requiresStepUp(path:string):boolean{return [API_V1.owner.approvalDecision,API_V1.owner.killSwitch,API_V1.owner.billingLock,API_V1.owner.securityScan,API_V1.owner.killSwitchReleaseRequest].includes(path as never);}
  private assertStepUp(s:MobileSession):void{if(!s.mfaVerified||!s.stepUpVerifiedUntil||Date.parse(s.stepUpVerifiedUntil)<=this.now())throw new MobileAuthError("STEP_UP_REQUIRED","A fresh server-verified owner 2FA step-up is required.");}
  private assertScope(s:MobileSession):void{if(s.issuer!==this.scope.issuer||s.audience!==this.scope.audience)throw new MobileAuthError("SESSION_SCOPE_MISMATCH","Issuer/audience mismatch.");}
  private async requireSession():Promise<MobileSession>{const s=this.session??await this.restoreSession();if(!s)throw new MobileAuthError("AUTH_REQUIRED","Authenticate first.");if(Date.parse(s.expiresAt)<=this.now())throw new MobileAuthError("SESSION_EXPIRED","Session expired.");this.assertScope(s);return s;}
  private mockResponse<T>(method:string,path:string,body:unknown):T{return {mode:"SANDBOX_MOCK",role:this.scope.role,method,path,accepted:true,body:body??null,generatedAt:new Date(this.now()).toISOString()} as T;}
}
export class MemoryMobileStore implements MobileKeyValueStore {private readonly values=new Map<string,string>();async getItem(k:string){return this.values.get(k)??null;}async setItem(k:string,v:string){this.values.set(k,v);}async removeItem(k:string){this.values.delete(k);}}
export const MOBILE_AUTH_REALMS=Object.freeze({user:{issuer:"oq-user-auth",audience:"oq-user-apps",storageNamespace:"oq:user:"},owner:{issuer:"oq-owner-auth",audience:"oq-owner-apps",storageNamespace:"oq:owner:"},billingKillLock:true,paidFallbackAllowed:false});
