import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
const pins=Object.freeze({
 namespace:'b3599ece14a29d99908fbda09efda7f73ee6e6ac6051b040c6cce40e490cc0e4',
 ownerAccountId:'SYNTHETIC_NEW_NUM_REPORT_20261114',productId:'COM-REPORT-NUMEROLOGY-FULL',
 orderId:'ord_SYNTHETICNEWNUMREPORT20261114',purchaseId:'pur_ord_SYNTHETICNEWNUMREPORT20261114',
 reportId:'55411ec1e69623ea826d35ac659e611a43335a410ab77081109043d18253ac50',
 authorityDigest:'947205b7cb6404779b3647a30f868e154a47991f3c7b65a302040230375a24c5',
 envelopeId:'58fc0a62-ed2a-46de-8de4-cfbd0c14e5ff',
 sqlRequestId:'7203d017bfbd0a0ef46ccdab6d37a3cfd35db22b05ff7807d121618cb6412346',
 lifecycleRequestId:'NUM-FULL19:2415267e78ba8b382df8a20f6da5ad522e009c46aa1154989464fe2ff740fe95',
 contextId:'de8c63413ba794a43b0c3ae8d926dda1bc5a3180618aa65ff4ea43a703038b92',
 retainedMicroUSD:488891
});
const proofs=Object.freeze({forensic:'18c5ce2fa0157ad12018a6d52a47bc1c97867765fc09704a4dbc226e76197823',driver:'3d860c6bc942591618b50de2e8300eb937db29b147eb93c73078ff5c7748494b',stop:'09ef4b19b0c6782d4d419cadc506c6c9cec04ce40b35fe7d64febece9ef43675',serialization:'35232ac6d9b5f49fdf2282bceb6c033d0d205376e3cb39fa43ff7d57aa5ea746'});
const KEY='NO_DISPATCH_AUDIT:'+pins.sqlRequestId,VERSION='NUM_EXACT_NO_DISPATCH_AUDIT_R1';
const capabilities=new WeakMap();
const enabled=env=>env?.PHIOS_NUM_NOSEND_AUDIT_ENABLED==='true'&&env.STRIPE_ENVIRONMENT==='QA'&&['local','qa','preview'].includes(env.PHIOS_ENVIRONMENT);
const sameBinding=b=>b&&['ownerAccountId','productId','orderId','reportId','authorityDigest'].every(k=>b[k]===pins[k])&&(!b.purchaseId||b.purchaseId===pins.purchaseId);
function originalRequest(ledger){const r=ledger?.requests?.[pins.lifecycleRequestId];return sameBinding(ledger)&&r?.state==='UNKNOWN'&&r.phase==='REPAIR'&&Math.ceil(r.reservedUsd*1e6)===pins.retainedMicroUSD&&r.actualUsd==null;}
async function originalSql(env){
 const row=await env.RUNTIME_DB.prepare('SELECT x.*,a.owner_account_id,a.purchase_id,a.product_id FROM provider_product_cost_entries x JOIN provider_product_cost_envelopes a ON a.envelope_id=x.envelope_id WHERE x.request_id=?').bind(pins.sqlRequestId).first();
 if(!row||row.envelope_id!==pins.envelopeId||row.owner_account_id!==pins.ownerAccountId||row.purchase_id!==pins.purchaseId||row.product_id!==pins.productId||row.context_id!==pins.contextId||row.cost_class!=='MODEL'||row.state!=='USAGE_UNKNOWN'||row.reserved_micro_usd!==pins.retainedMicroUSD||row.measured_micro_usd!==null)fail('NUM_NOSEND_ORIGINAL_SQL_BINDING_CHANGED');
 return row;
}
async function validateRecord(record){
 const {auditDigest,...body}=record||{};
 const expected={version:VERSION,status:'VERIFIED_NO_DISPATCH_ENCUMBRANCE_RETAINED',...pins,proofs,retainedState:'USAGE_UNKNOWN',retainedLifecycleState:'UNKNOWN',releaseOrSettlementAllowed:false};
 if(canonicalJson(body)!==canonicalJson(expected)||auditDigest!==await sha256Hex(canonicalJson(expected)))fail('NUM_NOSEND_AUDIT_INTEGRITY');
 return record;
}
// Server-only cost-owner operation. No HTTP endpoint accepts these proof bytes.
// Original financial rows and lifecycle requests are never rewritten.
export async function appendNumNoDispatchAudit(env,{store,binding,evidence}){
 if(!enabled(env)||!sameBinding(binding)||store?.namespace!==pins.namespace||!store.withLock||!store.putIfAbsent)fail('NUM_NOSEND_AUDIT_OWNER_SCOPE_REQUIRED');
 if(!evidence||Object.keys(evidence).length!==4)fail('NUM_NOSEND_EXACT_PROOFS_REQUIRED');
 for(const [key,expected] of Object.entries(proofs))if(!Object.hasOwn(evidence,key)||await sha256Hex(evidence[key])!==expected)fail('NUM_NOSEND_EXACT_PROOFS_REQUIRED');
 return store.withLock('lifecycle',async()=>{
  if(!originalRequest(await store.get('lifecycle')))fail('NUM_NOSEND_ORIGINAL_LIFECYCLE_CHANGED');
  await originalSql(env);
  let record=await store.get(KEY);
  if(record)return validateRecord(record);
  const body={version:VERSION,status:'VERIFIED_NO_DISPATCH_ENCUMBRANCE_RETAINED',...pins,proofs,retainedState:'USAGE_UNKNOWN',retainedLifecycleState:'UNKNOWN',releaseOrSettlementAllowed:false};
  record={...body,auditDigest:await sha256Hex(canonicalJson(body))};
  if(!await store.putIfAbsent(KEY,record))await validateRecord(await store.get(KEY));
  await originalSql(env);
  return validateRecord(await store.get(KEY));
 });
}
export async function loadNumNoDispatchAudit(env,binding){
 if(!enabled(env)||!sameBinding(binding))return null;
 const row=await env.RUNTIME_DB.prepare('SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key=?').bind(pins.namespace,KEY).first();
 if(!row)return null;
 const record=await validateRecord(JSON.parse(row.value_json));await originalSql(env);
 const lifecycle=await env.RUNTIME_DB.prepare('SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key=?').bind(pins.namespace,'lifecycle').first();
 if(!lifecycle||!originalRequest(JSON.parse(lifecycle.value_json)))fail('NUM_NOSEND_ORIGINAL_LIFECYCLE_CHANGED');
 const capability=Object.freeze({});capabilities.set(capability,{db:env.RUNTIME_DB,record});return capability;
}
export function isAuditedNumNoDispatch(capability,ledger,requestId){
 return capabilities.has(capability)&&requestId===pins.lifecycleRequestId&&originalRequest(ledger);
}
export async function auditedNumNoDispatchSqlRequest(env,{ownerAccountId,envelopeId}){
 if(ownerAccountId!==pins.ownerAccountId||envelopeId!==pins.envelopeId)return null;
 const cap=await loadNumNoDispatchAudit(env,pins);
 return cap&&capabilities.get(cap)?.db===env.RUNTIME_DB?pins.sqlRequestId:null;
}
