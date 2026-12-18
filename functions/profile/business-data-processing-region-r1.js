// Deployment configuration evidence, not a customer consent or entitlement.
// Candidate EU/US regions are NOT an admission to the current global deployment.
const fail=()=>{throw Object.assign(Error('BUSINESS_REGION_CHAIN_NOT_VERIFIED'),{code:'BUSINESS_REGION_CHAIN_NOT_VERIFIED',status:503});};
const ref=v=>typeof v==='string'&&v.length>=8&&v.length<=300;
export function requireBusinessProcessingRegion(context,{now=Date.now(),erasureOnly=false}={}){
 const env=context.env||{},host=new URL(context.request.url).hostname;
 if(env.PHIOS_BUSINESS_LOCAL_SYNTHETIC_VALIDATION==='true'&&env.PHIOS_ENVIRONMENT==='local-test'&&['localhost','127.0.0.1','[::1]'].includes(host))return {scope:'ISOLATED_LOCAL_SYNTHETIC_NOT_PRODUCTION',region:null};
 let r;try{if(typeof env.PHIOS_BUSINESS_REGION_CHAIN_JSON!=='string'||env.PHIOS_BUSINESS_REGION_CHAIN_JSON.length>16000)fail();r=JSON.parse(env.PHIOS_BUSINESS_REGION_CHAIN_JSON);}catch{fail();}
 if(r?.schemaVersion!=='BUSINESS_REGION_CHAIN_R1'||!['EU','US'].includes(r.region)||r.approvedForProduction!==true||!ref(r.ownerApprovalRef)||!ref(r.legalBasisEvidenceRef)||!ref(r.safeguardsEvidenceRef)||!Number.isFinite(Date.parse(r.verifiedAt))||Date.parse(r.verifiedAt)>now||!Number.isFinite(Date.parse(r.expiresAt))||Date.parse(r.expiresAt)<=now&&!erasureOnly||r.customerContentTrainingAllowed!==false||r.erasureAfterExpiryAllowed!==true)fail();
 const heads=[env.CF_PAGES_COMMIT_SHA,env.PHIOS_DEPLOYED_SHA].filter(Boolean);if(!heads.length||!/^[a-f0-9]{40}$/.test(r.finalHead||'')||heads.some(head=>head!==r.finalHead))fail();
 for(const key of ['storage','execution','ocr','llm','database','queues','logs','cache','backups','thirdParties']){const c=r.components?.[key];if(!c||!ref(c.evidenceRef)||!['VERIFIED_IN_REGION','NOT_USED_VERIFIED'].includes(c.status)||c.status==='VERIFIED_IN_REGION'&&c.region!==r.region)fail();}
 // No endpoint accepts this record. Installation remains a governed production
 // configuration change supported by the referenced full-chain evidence.
 return {scope:'APPROVED_DEPLOYMENT_BOUND_PRIVATE_PROCESSING',region:r.region,expiresAt:r.expiresAt};
}
