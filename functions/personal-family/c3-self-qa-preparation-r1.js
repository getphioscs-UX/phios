// Independent proposal. C4 must admit the server contract before reception.
// No route, flag, persistence, entitlement, PDF or publishing capability.
import {isolatedCustomerScope} from '../_lib/isolated-customer-scope-r1.js';
import {authenticate} from '../account/oidc-auth.js';
import {readC3SelfSourceBindingCandidate} from './c3-self-source-binding-reader-r1.js';
import {createC3ProductConsumers} from './c3-product-consumers-r1.js';
import {renderC3ProductReport} from './c3-product-report-r1.js';
const PURPOSE='QA_REPORT_PREPARATION_ONLY';
const methods={PROFILE_REPORT:'profile',FINANCIAL_REPORT:'financial',WILL_PREPARATION:'will'};
const need=(v,code)=>{if(!v)throw Object.assign(Error(code),{code,status:403});};
const only=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));

// admitQaPreparation is a C4-controlled server callback, never an HTTP/body
// field. It is deliberately absent by default. Its admission is a separate gate.
export function createC3SelfQaPreparationAdapter({admitQaPreparation}={}){
 need(typeof admitQaPreparation==='function','C3_QA_C4_PREPARATION_CONTRACT_REQUIRED');
 return Object.freeze({async prepare(context,request){
  need(only(request,['subjectId','operation','locale'])&&typeof request.subjectId==='string'&&request.subjectId&&methods[request.operation]&&['en','zh-Hans'].includes(request.locale),'C3_QA_SELECTOR_ONLY');
  const query={subjectId:request.subjectId,operation:request.operation,locale:request.locale};
  need(isolatedCustomerScope(context),'C3_QA_ISOLATED_SCOPE_REQUIRED');
  const actor=await authenticate(context);need(actor?.authenticated&&actor.verified,'C3_QA_NATIVE_ACTOR_REQUIRED');
  const c={...context,data:{...context.data,symbolicAccountIdentity:actor}};
  let firstSnapshot=null,lastLineage=null;
  async function readForThisPreparation(ctx,q){
   need(isolatedCustomerScope(ctx),'C3_QA_ISOLATED_SCOPE_REQUIRED');
   need(q.subjectId===query.subjectId&&q.operation===query.operation&&q.locale===query.locale,'C3_QA_OPERATION_CHANGED');
   const current=await authenticate(ctx);need(current?.verified&&current.authenticated&&current.userId===actor.userId&&current.sessionId===actor.sessionId,'C3_QA_SESSION_CHANGED');
   // Original reader performs all real Person/REPORT/member/grant/current-source
   // checks. Its false authority outputs remain untouched.
   const checked=await readC3SelfSourceBindingCandidate(ctx,query);
   need(checked.authorized===false&&checked.productAuthorized===false&&checked.candidateSource?.authorized===false&&checked.lineage.nativeParticipantRef===actor.userId,'C3_QA_READER_BOUNDARY_CHANGED');
   if(firstSnapshot===null)firstSnapshot=checked.bindingSnapshotDigest;
   need(checked.bindingSnapshotDigest===firstSnapshot,'C3_QA_SELECTION_CHANGED_REOPEN_REQUIRED');
   const permit=await admitQaPreparation(Object.freeze({purpose:PURPOSE,actorId:actor.userId,sessionId:actor.sessionId,subjectId:query.subjectId,operation:query.operation,locale:query.locale,personId:checked.lineage.personId,bindingSnapshotDigest:checked.bindingSnapshotDigest}));
   need(Object.isFrozen(permit)&&only(permit,['purpose','actorId','sessionId','subjectId','operation','locale','personId','bindingSnapshotDigest','expiresAt'])&&permit.purpose===PURPOSE&&permit.actorId===actor.userId&&permit.sessionId===actor.sessionId&&permit.subjectId===query.subjectId&&permit.operation===query.operation&&permit.locale===query.locale&&permit.personId===checked.lineage.personId&&permit.bindingSnapshotDigest===firstSnapshot&&Number.isFinite(permit.expiresAt)&&permit.expiresAt>Date.now()&&permit.expiresAt<=ctx.data.isolatedTestAccess.expiresAt*1000,'C3_QA_C4_PREPARATION_NOT_ADMITTED');
   lastLineage=checked.lineage;
   // Only the local injected consumer callback receives this per-read permit.
   // It does not upgrade the reader, Paid rights or customer release authority.
   return {...checked.candidateSource,authorized:true,productAuthorized:false,sourceBindingContractAdmitted:false,preparationPurpose:PURPOSE};
  }
  const consumers=createC3ProductConsumers({readAuthorizedSource:readForThisPreparation});
  const p=await consumers[methods[query.operation]](c,{subjectId:query.subjectId,locale:query.locale});
  need(p.customerReleaseGranted===false&&p.persisted===false&&p.providerCalls===0,'C3_QA_PRODUCT_BOUNDARY_CHANGED');
  const html=renderC3ProductReport(p,{presentation:PURPOSE});
  await readForThisPreparation(c,query);
  return {state:'QA_HTML_PREPARATION_CANDIDATE',purpose:PURPOSE,kind:p.kind,locale:query.locale,html,productDigest:p.productDigest,lineage:lastLineage,bindingSnapshotDigest:firstSnapshot,productAuthorized:false,paidEntitlementGranted:false,customerReleaseGranted:false,familyAuthorized:false,professionalLegalAuthority:false,pdfGenerated:false,persisted:false,providerCalls:0};
 }});
}
