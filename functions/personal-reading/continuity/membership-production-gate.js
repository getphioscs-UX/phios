import {sha256Hex} from '../../commerce/commerce-crypto.js';
const grants=new WeakSet();
const fail=code=>{throw Object.assign(Error(code),{code,status:503});};
export function productionKnowledgeReady(env){return env.PHIOS_MEMBERSHIP_ASK_CREDIT_ENABLED==='true'&&env.PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED==='true'&&env.PHIOS_CONTINUITY_DISPATCHER==='CREDIT_V1'&&env.PHIOS_CONTINUITY_PROVIDER_ENABLED!=='true'&&env.PHIOS_MEMBERSHIP_MODEL_CALIBRATION==='COMPACT_REVIEW_V3_ACCEPTED'&&env.PHIOS_MEMBERSHIP_COST_PROFILE==='LUNA_METER_V1_ACCEPTED';}
export function createProductionKnowledgeCapability(env){if(!productionKnowledgeReady(env))fail('MEMBERSHIP_EXECUTION_CLOSED');const capability=Object.freeze({});grants.add(capability);return capability;}
export function isProductionKnowledgeCapability(env,capability){return grants.has(capability)&&productionKnowledgeReady(env);}
export function requireLegacyContinuityRoute(env){if(env.PHIOS_CONTINUITY_DISPATCHER==='CREDIT_V1')fail('LEGACY_CONTINUITY_DISPATCH_FENCED');if(env.PHIOS_CONTINUITY_DISPATCHER&&env.PHIOS_CONTINUITY_DISPATCHER!=='LEGACY')fail('CONTINUITY_DISPATCHER_CLOSED');}

// Deployment configuration is evidence, not a client entitlement or a new ledger.
// The exact rates below are the existing LUNA_METER_V1 meter and conservative
// reservation contract. A changed tariff needs a reviewed meter successor.
export async function requireMembershipProviderAdmission(env,now=Date.now()){
 if(!productionKnowledgeReady(env)||!env.OPENAI_API_KEY)fail('MEMBERSHIP_SERVICE_NOT_READY');
 let a;try{const raw=env.PHIOS_MEMBERSHIP_MODEL_ADMISSION;if(typeof raw!=='string'||raw.length>16384)fail('MEMBERSHIP_MODEL_ADMISSION_REQUIRED');a=JSON.parse(raw);}catch{fail('MEMBERSHIP_MODEL_ADMISSION_REQUIRED');}
 if(!a||typeof a!=='object'||Array.isArray(a))fail('MEMBERSHIP_MODEL_ADMISSION_REQUIRED');
 const head=env.CF_PAGES_COMMIT_SHA||env.PHIOS_DEPLOYED_SHA;
 const checked=Date.parse(a.verifiedAt),expires=Date.parse(a.expiresAt),p=a.pricing;
 const current=(start,end)=>Number.isFinite(now)&&Number.isFinite(start)&&Number.isFinite(end)&&start<=now&&end>now&&end>start&&end-start<=31*86400000;
 if(a.state!=='ACCOUNT_MODEL_VERIFIED'||a.modelId!=='gpt-5.6-luna'||!current(checked,expires)||
    !/^[a-f0-9]{40}$/.test(head||'')||a.deploymentSha!==head||
    [env.CF_PAGES_COMMIT_SHA,env.PHIOS_DEPLOYED_SHA].some(v=>v&&v!==head)||
    a.keySha256!==await sha256Hex(env.OPENAI_API_KEY)||typeof a.evidenceRef!=='string'||!a.evidenceRef.trim()||a.evidenceRef.length>240)fail('MEMBERSHIP_MODEL_ADMISSION_REQUIRED');
 if(!p||!current(Date.parse(p.verifiedAt),Date.parse(p.reviewAfter))||!/^https:\/\//.test(p.source||'')||
    p.inputNanoUsdPerToken!==200||p.cachedInputNanoUsdPerToken!==20||p.cacheWriteNanoUsdPerToken!==50||p.outputNanoUsdPerToken!==1200||
    p.serviceTier!=='default')fail('MEMBERSHIP_CURRENT_PRICING_REQUIRED');
 return Object.freeze({modelId:a.modelId,deploymentSha:head,evidenceRef:a.evidenceRef,expiresAt:a.expiresAt});
}
export async function membershipProviderReady(env){try{await requireMembershipProviderAdmission(env);return true;}catch{return false;}}

// Readiness delegation only: no key, Provider execution, credit or entitlement.
// The finite checkout owner closes this request-local binding in its finally.
const checkoutReadiness=new WeakMap();
export async function bindMembershipCheckoutReadiness(parent,child,alive){
 if(typeof alive!=='function'||!parent||!child||parent===child)fail('MEMBERSHIP_CHECKOUT_SCOPE_REQUIRED');
 alive();await requireMembershipProviderAdmission(parent);alive();
 const original={key:parent.OPENAI_API_KEY,admission:parent.PHIOS_MEMBERSHIP_MODEL_ADMISSION,head:parent.CF_PAGES_COMMIT_SHA,deployed:parent.PHIOS_DEPLOYED_SHA};
 checkoutReadiness.set(child,async()=>{
  alive();if(parent.OPENAI_API_KEY!==original.key||parent.PHIOS_MEMBERSHIP_MODEL_ADMISSION!==original.admission||parent.CF_PAGES_COMMIT_SHA!==original.head||parent.PHIOS_DEPLOYED_SHA!==original.deployed)fail('MEMBERSHIP_CHECKOUT_SCOPE_CHANGED');
  const result=await requireMembershipProviderAdmission(parent);alive();return result;
 });
}
export async function requireMembershipCheckoutProviderAdmission(env){
 const read=checkoutReadiness.get(env);return read?read():requireMembershipProviderAdmission(env);
}
