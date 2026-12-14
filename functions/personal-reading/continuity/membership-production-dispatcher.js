import {createProductionKnowledgeCapability,productionKnowledgeReady,requireMembershipProviderAdmission} from './membership-production-gate.js';
import {runAutomaticDeliveryCandidate} from './membership-auto-delivery-candidate.js';
import {prepareKnowledgeMembershipAsk} from './membership-knowledge-service.js';
import {prepareArticleMembershipAsk} from './membership-article-service.js';
import {personIdentity} from '../../account/canonical-person-store.js';
import {activeContinuitySubscription} from './continuity-quota-d1.js';
import {shortDeliveryMaximum} from './membership-short-delivery-qa.js';
export {productionKnowledgeReady};
export function productionArticleReady(env){
 return productionKnowledgeReady(env)&&env.PHIOS_MEMBERSHIP_ARTICLE_EXECUTION_ENABLED==='true';
}
export async function executeProductionKnowledge(context,input){
 const article=Boolean(input.articleSlug);
 if(article&&!productionArticleReady(context.env))throw Object.assign(Error('ARTICLE_EXECUTION_CLOSED'),{code:'ARTICLE_EXECUTION_CLOSED',status:503});
 const env=context.env,capability=createProductionKnowledgeCapability(env),owner=personIdentity(context).userId;
 const subscription=await activeContinuitySubscription(env,owner);
 // Existing tasks return through the original digest/owner/source checks and
 // do not need a new key/profile to replay. New reservations must be admitted
 // before any slot or monetary state is written.
 const prior=await env.RUNTIME_DB.prepare('SELECT task_id FROM continuity_ask_tasks WHERE task_id=? AND owner_account_id=?').bind(input.taskId,owner).first();
 if(!prior)await requireMembershipProviderAdmission(env);
 const row=await env.RUNTIME_DB.prepare('SELECT envelope_id FROM provider_product_cost_envelopes WHERE envelope_id=? AND owner_account_id=? AND product_id=?').bind('CONTINUITY-'+subscription.stripe_subscription_id,owner,'COM-SUBSCRIPTION-MONTHLY').first();if(!row)throw Object.assign(Error('ACTIVE_MEMBERSHIP_OR_BALANCE_REQUIRED'),{code:'ACTIVE_MEMBERSHIP_OR_BALANCE_REQUIRED',status:409});
 return runAutomaticDeliveryCandidate(context,input,{capability,prepare:article?prepareArticleMembershipAsk:prepareKnowledgeMembershipAsk,platformEnvelopeId:row.envelope_id,evidenceKind:article?'CUSTOMER_ARTICLE_EXECUTION':'CUSTOMER_KNOWLEDGE_EXECUTION',beforeInvoke:async(body,{maximumMicroUSD})=>{
  await requireMembershipProviderAdmission(env);
  if(!(article?productionArticleReady(env):productionKnowledgeReady(env))||body.model!=='gpt-5.6-luna'||body.tools?.length||shortDeliveryMaximum(body)>maximumMicroUSD)throw Error('MEMBERSHIP_PROVIDER_REQUEST_NOT_ADMITTED');
 },invoke:async(body)=>{
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.OPENAI_API_KEY},body:JSON.stringify({...body,text:{format:{type:'json_object'}}}),signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error('MEMBERSHIP_PROVIDER_REQUEST_FAILED');const raw=await response.json();
  return {status:raw.status,usage:raw.usage,providerRequestId:raw.id||null,text:raw.output_text||raw.output?.flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('')||''};
 }});
}
