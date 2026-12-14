import {openProductCostEnvelope,reserveProductCost,settleProductCost} from '../provider-cost/product-cost-envelope.js';
import {digest} from '../account/oidc-auth.js';
// Adapter to the existing SQL cost owner, not a second monetary ledger.
// openProductCostEnvelope verifies existing paid purchase and child entitlement.
export async function createPaidProductCostAuthority(env,binding){
 const {ownerAccountId,purchaseId,productId,reportId,authorityDigest,economicsVersion}=binding||{};
 if(!reportId||!authorityDigest)throw Error('PAID_PRODUCT_COST_REPORT_BINDING_REQUIRED');
 const envelope=await openProductCostEnvelope(env,{ownerAccountId,purchaseId,productId,economicsVersion});
 const contextId=await digest(JSON.stringify({reportId,authorityDigest}));
 const id=requestId=>digest(JSON.stringify({ownerAccountId,purchaseId,productId,reportId,authorityDigest,requestId}));
 const freshReservations=new WeakMap();
 return Object.freeze({ownerAccountId,purchaseId,productId,
  async reserve(request){const requestId=await id(request.requestId),result=await reserveProductCost(env,{ownerAccountId,envelopeId:envelope.envelope_id,requestId,contextId,costClass:'MODEL',conservativeMaximumUSD:request.projectedMaximumUsd,payload:{spendStage:request.phase,sourceVersion:authorityDigest}});if(result.newReservation)freshReservations.set(result,requestId);return result;},
  async settleNotDispatched(request,reservation){const requestId=await id(request.requestId);if(!reservation||freshReservations.get(reservation)!==requestId)throw Error('PAID_COST_FRESH_RESERVATION_WITNESS_REQUIRED');freshReservations.delete(reservation);return settleProductCost(env,{ownerAccountId,requestId,measuredUSD:0,costBasis:'SERVER_AUTHORITY_REJECTED_BEFORE_PROVIDER_CALLBACK',payload:{spendStage:request.phase,sourceVersion:authorityDigest,providerRequests:0,estimateBasis:'OWNED_PRE_DISPATCH_AUTHORITY_GUARD'}});},
  async settle(request,measuredUSD){return settleProductCost(env,{ownerAccountId,requestId:await id(request.requestId),measuredUSD,costBasis:'PROVIDER_REPORTED_TOKENS_X_VERIFIED_RATES',payload:{spendStage:request.phase,sourceVersion:authorityDigest}});}
 });
}
