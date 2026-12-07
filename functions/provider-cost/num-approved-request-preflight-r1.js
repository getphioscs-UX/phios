import {loadNumNoDispatchAudit,isAuditedNumNoDispatch} from './num-no-dispatch-audit-r1.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
export const NUM5_VERSION='PHIOS-NUM-USD5-OWNER-2026-12-07';
export const NUM5_APPROVAL_SHA256='24cb6c75e08a27b3d31a6c750a6f49a0a4d7ced3653158bd3cf8b817bd128590';
export const NUM5_PRODUCT='COM-REPORT-NUMEROLOGY-FULL';
const NS='b3599ece14a29d99908fbda09efda7f73ee6e6ac6051b040c6cce40e490cc0e4';
const UNKNOWN='NUM-FULL19:2415267e78ba8b382df8a20f6da5ad522e009c46aa1154989464fe2ff740fe95';
const PINS=Object.freeze({ownerAccountId:'SYNTHETIC_NEW_NUM_REPORT_20261114',purchaseId:'pur_ord_SYNTHETICNEWNUMREPORT20261114',productId:NUM5_PRODUCT,orderId:'ord_SYNTHETICNEWNUMREPORT20261114',reportId:'55411ec1e69623ea826d35ac659e611a43335a410ab77081109043d18253ac50',authorityDigest:'947205b7cb6404779b3647a30f868e154a47991f3c7b65a302040230375a24c5'});
export const NUM5_ENVELOPE='58fc0a62-ed2a-46de-8de4-cfbd0c14e5ff';
const caps=new WeakMap(),proofs=new WeakMap();
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
const same=b=>b&&Object.entries(PINS).every(([k,v])=>b[k]===v||k==='purchaseId'&&b[k]===undefined);
export const NUM5_CONFIG=Object.freeze({version:NUM5_VERSION,approvalSHA256:NUM5_APPROVAL_SHA256,namespace:NS,...PINS,envelopeId:NUM5_ENVELOPE,maximumMicroUSD:5000000,followupReserveMicroUSD:2079552,maximumNewCalls:9});
export const NUM5_FOLLOWUP_PROFILE=Object.freeze({modelId:'gpt-5.6-sol',maxOutputTokens:6000,providerMaxOutputTokens:128000,contextTokens:1050000,inputPricePerMillion:5,cachedInputPricePerMillion:.5,outputPricePerMillion:30,cacheWritesBilled:true,cacheWriteTTL:'30m',cacheWriteInputPricePerMillion:6.25,cacheWrite12hInputPricePerMillion:12.5,longContextInputThresholdTokens:272000,longContextPricing:{input:10,cachedInput:1,output:45,cacheWriteInputPricePerMillion:12.5,cacheWrite12hInputPricePerMillion:25},pricingSource:'https://developers.openai.com/api/docs/models/gpt-5.6-sol.md',pricingVerified:true,pricingVerifiedAt:'2026-12-07',pricingReviewAfter:'2026-12-08'});
const slots=Object.freeze([
 ['29918ed2f376af55d016b2a8fc47aeba70f2ca4d9df09e1465fc50ac37a4f0e9',57875,15674,9000,19770,393563],
 ['02aa8bf5aa4c5e76b0de0af5cdc3a9ffec49df1c8aeec5148aaae6974c840b13',51853,13985,9000,18081,383007],
 ['c30d4f41abd7f7f5457f6f7419ca2f25cbd58b762aaf2cbb6292fb9c661aa928',52409,14187,9000,18283,384269],
 [null,null,null,4000,52382,447388],[null,null,null,9000,52382,597388],
 ...Array.from({length:4},()=>[null,null,null,6000,54382,519888])]);
export function num5CapabilityDetails(capability,binding){const c=caps.get(capability);if(!c||binding&&!same(binding))fail('NUM5_OPAQUE_AUTHORITY_REQUIRED');return c;}
// Only a server environment + original private audit can mint this opaque object.
// Client request JSON, a copied receipt or an arbitrary model profile cannot.
export async function loadNum5Authority(env,binding){
 if(env?.PHIOS_NUM_FIVE_DOLLAR_POLICY_ENABLED!=='true'||env.STRIPE_ENVIRONMENT!=='QA'||!['local','qa','preview'].includes(env.PHIOS_ENVIRONMENT)||!same(binding))return null;
 let config;try{config=JSON.parse(env.PHIOS_NUM_APPROVED_POLICY_JSON);}catch{fail('NUM5_APPROVED_CONFIGURATION_REQUIRED');}
 if(canonicalJson(config)!==canonicalJson(NUM5_CONFIG))fail('NUM5_APPROVED_CONFIGURATION_CHANGED');
 const audit=await loadNumNoDispatchAudit(env,binding);if(!audit)fail('NUM5_ORIGINAL_NOSEND_AUTHORITY_REQUIRED');
 const raw=await env.RUNTIME_DB.prepare('SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key=?').bind(NS,'lifecycle').first();
 if(!raw||!isAuditedNumNoDispatch(audit,JSON.parse(raw.value_json),UNKNOWN))fail('NUM5_ORIGINAL_NOSEND_AUTHORITY_REQUIRED');
 const cap=Object.freeze({});caps.set(cap,{env,binding:{...PINS},namespace:NS,audit,approvalSHA256:NUM5_APPROVAL_SHA256,envelopeId:NUM5_ENVELOPE});return cap;
}
export async function assertNum5PolicyInstalled(capability,binding){
 const c=num5CapabilityDetails(capability,binding),row=await c.env.RUNTIME_DB.prepare('SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key=?').bind(NS,'lifecycle').first();
 const ledger=row?JSON.parse(row.value_json):null;
 const sql=await c.env.RUNTIME_DB.prepare('SELECT * FROM provider_product_cost_envelopes WHERE envelope_id=? AND owner_account_id=?').bind(NUM5_ENVELOPE,PINS.ownerAccountId).first();
 if(ledger?.version!==NUM5_VERSION||ledger.hardCapUsd!==5||ledger.followupReserveUsd!==2.079552||ledger.numPolicyReception?.approvalSHA256!==NUM5_APPROVAL_SHA256||sql?.maximum_cost_micro_usd!==5000000||sql.authority_version!==NUM5_VERSION)fail('NUM5_POLICY_RECEPTION_REQUIRED');
 const auditRows=await c.env.RUNTIME_DB.prepare("SELECT state_key,value_json FROM report_generation_state WHERE namespace=? AND state_key IN ('NUM5_POLICY_RECEPTION','NUM5_ENVELOPE_POLICY_RECEPTION')").bind(NS).all();
 const audits=Object.fromEntries(auditRows.results.map(x=>[x.state_key,JSON.parse(x.value_json)])),life=audits.NUM5_POLICY_RECEPTION,envelope=audits.NUM5_ENVELOPE_POLICY_RECEPTION;
 if(life?.approvalSHA256!==NUM5_APPROVAL_SHA256||envelope?.approvalSHA256!==NUM5_APPROVAL_SHA256||life.beforeLedgerDigest!==await sha256Hex(canonicalJson(life.priorLedger))||life.requestsDigest!==await sha256Hex(canonicalJson(life.priorLedger.requests))||ledger.numPolicyReception.beforeLedgerDigest!==life.beforeLedgerDigest||canonicalJson(ledger.numPolicyReception.baselineRequestIds)!==canonicalJson(Object.keys(life.priorLedger.requests))||envelope.beforeEnvelopeDigest!==await sha256Hex(canonicalJson(envelope.priorEnvelope))||canonicalJson(sql)!==canonicalJson({...envelope.priorEnvelope,maximum_cost_micro_usd:5000000,authority_version:NUM5_VERSION}))fail('NUM5_POLICY_RECEPTION_CHANGED');
 for(const [id,request]of Object.entries(life.priorLedger.requests))if(canonicalJson(ledger.requests[id])!==canonicalJson(request))fail('NUM5_HISTORICAL_REQUEST_CHANGED');
 return NUM5_VERSION;
}
export function selectNum5FollowupProfile(capability){const c=num5CapabilityDetails(capability);let p;try{p=JSON.parse(c.env.NUM_REPORT_FOLLOWUP_MODEL_PROFILE);}catch{fail('NUM5_FOLLOWUP_PROFILE_NOT_INSTALLED');}if(canonicalJson(p)!==canonicalJson(NUM5_FOLLOWUP_PROFILE))fail('NUM5_FOLLOWUP_PROFILE_CHANGED');return {...p,standardContextPricing:{input:5,cachedInput:.5,output:30,cacheWriteInputPricePerMillion:6.25,cacheWrite12hInputPricePerMillion:12.5}};}
// CostOwner-only immutable private measurement installation; never a customer API.
// Future requests have no measurement until their actual wire is instantiated.
export async function appendNum5RequestMeasurement(capability,{store,slotId,wire,wholeWireLocalBpeTokens}){
 const c=num5CapabilityDetails(capability);if(store?.namespace!==NS||!store.withLock||!store.putIfAbsent||!Number.isSafeInteger(slotId)||slotId<4||slotId>9||typeof wire!=='string'||!Number.isSafeInteger(wholeWireLocalBpeTokens)||wholeWireLocalBpeTokens<1)fail('NUM5_MEASUREMENT_OWNER_SCOPE_REQUIRED');
 const body=JSON.parse(wire),slot=slots[slotId-1],wireSHA256=await sha256Hex(wire),serializedWireBytes=new TextEncoder().encode(wire).length;
 if(Object.keys(body).some(k=>!['model','store','input','text','max_output_tokens'].includes(k))||body.store!==false||!Array.isArray(body.input)||body.text?.format?.type!=='json_schema')fail('NUM5_WIRE_PLAN_CHANGED');
 if(body.model!=='gpt-5.6-sol'||body.max_output_tokens!==slot[3]||wholeWireLocalBpeTokens+4096>slot[4])fail('NUM5_MEASURED_REQUEST_EXCEEDS_SLOT');
 const record={version:NUM5_VERSION,approvalSHA256:NUM5_APPROVAL_SHA256,slotId,wireSHA256,serializedWireBytes,wholeWireLocalBpeTokens,encoding:'o200k_base',tokenizerVersion:'0.12.0',framingAllowance:4096};
 const key='NUM5_MEASUREMENT:'+slotId+':'+wireSHA256;
 return store.withLock('lifecycle',async()=>{const prior=await store.get(key);if(prior){if(canonicalJson(prior)!==canonicalJson(record))fail('NUM5_MEASUREMENT_CONFLICT');return prior;}if(!await store.putIfAbsent(key,record))fail('NUM5_MEASUREMENT_CONFLICT');return record;});
}
export async function preflightNum5Request(capability,{wire,slotId,now=Date.now()}){
 const c=num5CapabilityDetails(capability);await assertNum5PolicyInstalled(capability,c.binding);
 if(!Number.isSafeInteger(slotId)||slotId<1||slotId>9||typeof wire!=='string')fail('NUM5_REQUEST_PREFLIGHT_REQUIRED');
 if(now<Date.parse(NUM5_FOLLOWUP_PROFILE.pricingVerifiedAt)||now>=Date.parse(NUM5_FOLLOWUP_PROFILE.pricingReviewAfter))fail('NUM5_VERIFIED_PRICING_EXPIRED');
 const slot=slots[slotId-1],body=JSON.parse(wire),wireSHA256=await sha256Hex(wire),serializedWireBytes=new TextEncoder().encode(wire).length;
 if(Object.keys(body).some(k=>!['model','store','input','text','max_output_tokens'].includes(k))||body.store!==false||!Array.isArray(body.input)||body.text?.format?.type!=='json_schema')fail('NUM5_WIRE_PLAN_CHANGED');
 if(body.model!=='gpt-5.6-sol'||body.max_output_tokens!==slot[3]||body.tools!==undefined||body.prompt_cache_retention!==undefined||body.prompt_cache_ttl!==undefined)fail('NUM5_WIRE_PLAN_CHANGED');
 let measurement;
 if(slotId<=3){if(wireSHA256!==slot[0]||serializedWireBytes!==slot[1])fail('NUM5_FROZEN_WIRE_CHANGED');measurement={wireSHA256,serializedWireBytes,wholeWireLocalBpeTokens:slot[2],framingAllowance:4096,encoding:'o200k_base',tokenizerVersion:'0.12.0'};}
 else {const row=await c.env.RUNTIME_DB.prepare('SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key=?').bind(NS,'NUM5_MEASUREMENT:'+slotId+':'+wireSHA256).first();if(!row)fail('NUM5_TRUSTED_MEASUREMENT_REQUIRED');measurement=JSON.parse(row.value_json);if(measurement.version!==NUM5_VERSION||measurement.approvalSHA256!==NUM5_APPROVAL_SHA256||measurement.slotId!==slotId||measurement.wireSHA256!==wireSHA256||measurement.serializedWireBytes!==serializedWireBytes||measurement.encoding!=='o200k_base'||measurement.tokenizerVersion!=='0.12.0'||measurement.framingAllowance!==4096||!Number.isSafeInteger(measurement.wholeWireLocalBpeTokens)||measurement.wholeWireLocalBpeTokens<1)fail('NUM5_TRUSTED_MEASUREMENT_CHANGED');}
 const planningInputMaximum=measurement.wholeWireLocalBpeTokens+measurement.framingAllowance;
 if(serializedWireBytes>measurement.serializedWireBytes||planningInputMaximum>slot[4])fail('NUM5_INDEPENDENT_BYTE_OR_TOKEN_LIMIT');
 const maximumMicroUSD=Math.ceil(planningInputMaximum*6.25+body.max_output_tokens*30);if(maximumMicroUSD>slot[5])fail('NUM5_SLOT_COST_LIMIT');
 const proof=Object.freeze({});proofs.set(proof,{capability,wire,slotId,wireSHA256,serializedByteMaximum:measurement.serializedWireBytes,planningInputMaximum,outputMaximum:body.max_output_tokens,projectedMaximumUsd:maximumMicroUSD/1e6,providerUsage:null});return proof;
}
export function inspectNum5RequestProof(proof,capability){const p=proofs.get(proof),right=num5CapabilityDetails(capability),left=p&&caps.get(p.capability);if(!left||left.env.RUNTIME_DB!==right.env.RUNTIME_DB)fail('NUM5_OPAQUE_WIRE_PREFLIGHT_REQUIRED');return Object.freeze({...p,capability:undefined});}
export function assertNum5RequestProof(proof,capability,request){const p=inspectNum5RequestProof(proof,capability),phase=p.slotId===5?'REPAIR':p.slotId>=6?'FOLLOWUP':'PRIMARY';if(request.phase!==phase||request.projectedMaximumUsd!==p.projectedMaximumUsd)fail('NUM5_PREFLIGHT_REQUEST_MISMATCH');return p;}
