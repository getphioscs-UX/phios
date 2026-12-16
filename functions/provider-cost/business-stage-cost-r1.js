import {businessProduct} from '../pws/commercial/business-commercial-policy-r1.js';
// Extra predicates on the ORIGINAL atomic product-envelope INSERT, not a ledger.
export function businessStageCostPredicate(productId,{costClass,payload,bound}){
 const p=businessProduct(productId);if(!p)return '1=1';
 const stage=payload.spendStage,stages=['MAIN','REVIEW','FOLLOWUP','OCR','INFRASTRUCTURE'];
 if(!stages.includes(stage)||costClass!==(stage==='INFRASTRUCTURE'?'INFRASTRUCTURE':'MODEL')||payload.sourceVersion!==p.policyVersion)throw Object.assign(Error('BUSINESS_COST_STAGE_REQUIRED'),{code:'BUSINESS_COST_STAGE_REQUIRED',status:409});
 if(stage==='FOLLOWUP'&&(!Number.isInteger(payload.maxOutputTokens)||payload.maxOutputTokens<1||payload.maxOutputTokens>p.maxFollowupOutputTokens||bound>p.maxFollowupMicroUsd))throw Object.assign(Error('BUSINESS_FOLLOWUP_COST_LIMIT'),{code:'BUSINESS_FOLLOWUP_COST_LIMIT',status:409});
 const sum=where=>`COALESCE((SELECT SUM(COALESCE(x.measured_micro_usd,x.reserved_micro_usd)) FROM provider_product_cost_entries x WHERE x.envelope_id=a.envelope_id AND ${where}),0)`;
 // stage is a server-enumerated literal; all amounts are immutable policy integers.
 const stageCap=p.capsMicroUsd[stage];
 return `${bound}<=${stageCap} AND ${sum(`json_extract(x.payload_json,'$.spendStage')='${stage}'`)}+?6<=${stageCap}`+(['MAIN','REVIEW','FOLLOWUP'].includes(stage)?` AND ${sum("json_extract(x.payload_json,'$.spendStage') IN ('MAIN','REVIEW','FOLLOWUP')")}+?6<=${p.capsMicroUsd.LLM}`:'');
}
