export interface ReferenceAwarenessInput { runtimeTime:string; verifiedJwt:{tenantId:string;userId:string}|null; trustedReferenceTime?:{value:string;source:string;verified:boolean}|null; legalReference?:{jurisdiction:string;source:string;verified:boolean}|null; }
export function buildReferenceAwareness(input:ReferenceAwarenessInput){
 if(!input.verifiedJwt?.tenantId||!input.verifiedJwt?.userId)throw new Error("VERIFIED_JWT_IDENTITY_REQUIRED");
 const trusted=input.trustedReferenceTime?.verified&&input.trustedReferenceTime.source?{status:"VERIFIED" as const,value:input.trustedReferenceTime.value,source:input.trustedReferenceTime.source}:{status:"UNVERIFIED" as const,value:null,source:null};
 const legal=input.legalReference?.verified&&input.legalReference.source&&input.legalReference.jurisdiction?{status:"VERIFIED" as const,jurisdiction:input.legalReference.jurisdiction,source:input.legalReference.source}:{status:"UNVERIFIED" as const,jurisdiction:null,source:null};
 return Object.freeze({runtimeTime:Object.freeze({status:"RUNTIME_TIME" as const,value:input.runtimeTime,trustedReference:false}),trustedReferenceTime:Object.freeze(trusted),accountIdentity:Object.freeze({status:"VERIFIED_JWT" as const,tenantId:input.verifiedJwt.tenantId,userId:input.verifiedJwt.userId}),legalReference:Object.freeze(legal)});
}
