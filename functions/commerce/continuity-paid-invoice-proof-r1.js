import {commerceEnvironment} from './commerce-environment.js';
const proofs=new WeakMap();
const fields=['ownerAccountId','subscriptionId','sourceId','purchaseId','periodStart','periodEnd','environment'];
// Server-module capability only; the sole issuer call is the verified Stripe event path.
export function issueContinuityPaidInvoiceProof(env,binding){
 if(!env?.RUNTIME_DB||(typeof env.RUNTIME_DB!=='object'&&typeof env.RUNTIME_DB!=='function'))throw Error('CONTINUITY_PAID_INVOICE_DATABASE_REQUIRED');
 const record={...binding,environment:commerceEnvironment(env)};
 if(fields.some(k=>k==='periodStart'||k==='periodEnd'?!Number.isSafeInteger(record[k]):typeof record[k]!=='string'||!record[k])||record.periodStart>=record.periodEnd)throw Error('CONTINUITY_PAID_INVOICE_PROOF_INVALID');
 const proof=Object.freeze({});proofs.set(proof,Object.freeze({...Object.fromEntries(fields.map(k=>[k,record[k]])),database:env.RUNTIME_DB}));return proof;
}
export function isContinuityPaidInvoiceProof(env,proof,binding){
 if(!proof||(typeof proof!=='object'&&typeof proof!=='function'))return false;
 const record=proofs.get(proof);return !!env?.RUNTIME_DB&&!!record&&record.database===env.RUNTIME_DB&&fields.every(k=>record[k]===(k==='environment'?commerceEnvironment(env):binding[k]));
}
