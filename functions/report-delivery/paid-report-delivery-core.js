import {commercialReportsEnabled,requireCommercialReportOrder,requireCommercialReportJob,commercialReportServiceOwner,assertCommercialReportPaidJob} from './report-commercial-admission-r1.js';
import {qaReportPurchaseAdapter,qaReportPurchaseDescriptor,completeQaReportPaidJobAdmission,qaReportExecutionDescriptor,completeQaReportExecutionAdmission} from './qa-report-purchase-scope-r1.js';
import {isAstR6AuthoringAdapter} from './ast-r6-authoring-phase-adapter.js';
import {withPaidReportLeaseHeartbeat} from './paid-report-lease-heartbeat.js';
import {personIdentity} from '../account/canonical-person-store.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
import {requireP9Owner,requireP9Job} from './p9-canary-admission.js';
import {PAID_REPORT_METHODS} from './paid-report-method-registry.js';
import {paidReportStateStore} from './paid-report-state-store.js';
import {PAID_REPORT_POLICY,TERMINAL_PAID_STATES,paidReportError,classifyReportFailure} from './paid-report-policy.js';
import {requireSharedPaidReportLocal,customerReportStatus,paidReportSubjectSnapshot} from './paid-report-readiness.js';
import {runPaidReportRefund,verifyPaidReportRefundTerminal} from './paid-report-refund.js';
import {digest} from '../account/oidc-auth.js';
import {paidReportWorkerContext} from './paid-report-worker-fence.js';
import {reconcilePaidReportDurableTruth} from './paid-report-reconciler.js';
export async function ensureVerifiedPaidReportJob(env,order,{registry=PAID_REPORT_METHODS,clock=Date.now}={}){
 requireSharedPaidReportLocal(env);const store=paidReportStateStore(env,clock),db=store.db,intentId=JSON.parse(order.context_json||'{}').reportIntentId;
 const commercial=commerceEnvironment(env)==='LIVE'&&commercialReportsEnabled(env);if(commercial)requireCommercialReportOrder(env,order);
 if(commerceEnvironment(env)==='LIVE'&&!commercial){const policy=requireP9Owner(env,order.customer_id,{clock,allowExpired:true});if(order.product_id!==policy.product||JSON.parse(order.context_json||'{}').p9Canary?.releaseCandidateDigest!==policy.releaseCandidateDigest)throw paidReportError('P9_PAYMENT_SCOPE_MISMATCH');}
 if(!intentId)return null;const saved=await store.readiness(intentId,order.customer_id),context=JSON.parse(order.context_json),frozen=context.reportSubject?paidReportSubjectSnapshot(context.reportSubject):null;
 // New checkouts bind payment to the verified subject at checkout, never to a
 // subsequently edited/pruned readiness row. Legacy purchases keep their path.
 const r=frozen?{...frozen,ownerAccountId:order.customer_id,productId:order.product_id,readinessId:intentId,presentation:context.reportPresentation}:saved,adapter=qaReportPurchaseAdapter(env,order.product_id,registry[r?.methodCode]),privateQa=qaReportPurchaseDescriptor(env,order.product_id);
 if(!r||(!privateQa&&!adapter?.p8Admitted&&!isAstR6AuthoringAdapter(adapter))||adapter.productId!==order.product_id||r.productId!==order.product_id||!frozen&&r.state!=='READY_TO_PAY'&&!(isAstR6AuthoringAdapter(adapter)&&r.state==='READY_FOR_AUTHORIZED_AUTHORING'))throw paidReportError('PAYMENT_READINESS_BINDING_REQUIRED');
 if(frozen&&(!adapter.supportedPresentations?.includes(r.presentation?.reportLocale)||r.presentation.reportLanguageMode!==(r.presentation.reportLocale==='bilingual'?'BILINGUAL':'SINGLE')))throw paidReportError('PURCHASE_PRESENTATION_MISMATCH');
 const p=await db.prepare("SELECT p.* FROM commerce_purchases p JOIN digital_entitlements e ON e.purchase_id=p.purchase_id JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id WHERE p.checkout_attempt_id=? AND p.customer_id=? AND p.product_id=? AND p.purchase_state='purchased' AND e.entitlement_status='active' AND e.product_id=p.product_id AND e.customer_id=p.customer_id AND o.order_state='FULFILLED' AND o.review_required=0 AND o.environment=?").bind(order.checkout_attempt_id,order.customer_id,order.product_id,commerceEnvironment(env)).first();
 if(!p)throw paidReportError('VERIFIED_PURCHASE_REQUIRED');
 if(isAstR6AuthoringAdapter(adapter)){if(!saved||saved.state!=='READY_FOR_AUTHORIZED_AUTHORING')throw paidReportError('AST_R6_SERVER_READINESS_REQUIRED');if(!privateQa)await adapter.admitAuthoringPaidJob(env,order,{...r,authoringPhase:saved.authoringPhase});}
 if(frozen&&!saved){
  // Rehydrate the existing FK owner only after the purchase is verified. The
  // captured-payment state cannot be reused as READY_TO_PAY for another sale.
  await store.saveReadiness({...r,state:'PAYMENT_CAPTURED',createdAt:clock(),updatedAt:clock(),expiresAt:clock()+PAID_REPORT_POLICY.readinessRetention});
  if(!await store.readiness(intentId,order.customer_id))throw paidReportError('PAYMENT_READINESS_BINDING_REQUIRED');
 }
 const presentation=JSON.parse(order.context_json).reportPresentation;
 if(presentation?.reportLocale!==r.presentation.reportLocale||presentation?.reportLanguageMode!==r.presentation.reportLanguageMode)throw paidReportError('PURCHASE_PRESENTATION_MISMATCH');
 const id=await digest([commerceEnvironment(env),p.purchase_id,r.methodCode,r.personId].join('\0'));
 const j={jobId:id,environment:commerceEnvironment(env),ownerAccountId:r.ownerAccountId,purchaseId:p.purchase_id,orderId:order.checkout_attempt_id,productId:r.productId,methodCode:r.methodCode,personId:r.personId,personVersion:r.personVersion,inputDigest:r.inputDigest,...(r.methodInputs?{methodInputs:r.methodInputs}:{}),...(isAstR6AuthoringAdapter(adapter)?{authoringPhase:saved.authoringPhase}:{}),readinessId:r.readinessId,presentation:r.presentation,authorityDigest:r.authorityDigest,reportId:(privateQa||commercial)&&r.methodCode==='BZR'?await digest(`${r.ownerAccountId}\0${order.checkout_attempt_id}\0${p.purchase_id}\0BAZI`):id,state:'DELIVERY_JOB_CREATED',...(privateQa?{privateQaReportExecutionRequired:true}:{}),...(commercial?{reportCommercialRelease:structuredClone(context.reportCommercialRelease)}:{}),stageIndex:0,attempts:0,rescueUsed:false,createdAt:clock(),updatedAt:clock(),dueAt:clock()+PAID_REPORT_POLICY.jobStartGrace};
 const inserted=await store.insertJob(j);if(privateQa){await completeQaReportPaidJobAdmission(env,inserted);if(isAstR6AuthoringAdapter(adapter))await adapter.admitAuthoringPaidJob(env,order,{...r,authoringPhase:saved.authoringPhase});}return inserted;
}
export function sharedPaidReportCore(context,{registry=PAID_REPORT_METHODS,clock=Date.now,refundTransport,crashAfter,observe=()=>{}}={}){
 requireSharedPaidReportLocal(context.env);const privateExecution=qaReportExecutionDescriptor(context),owner=privateExecution?privateExecution.ownerAccountId:commercialReportServiceOwner(context)||personIdentity(context).userId,store=paidReportStateStore(context.env,clock);
 if(commerceEnvironment(context.env)==='LIVE'&&!commercialReportsEnabled(context.env))requireP9Owner(context.env,owner,{clock,allowExpired:true});
 const methods=['prepare','generate','validate','compile','render','release'],states=['DELIVERY_JOB_CREATED','GENERATING','VALIDATING_OUTPUT','COMPILING_PUBLICATION','RENDERING','RENDERING'];
 const event=(name,j)=>observe({event:name,jobId:j.jobId,methodCode:j.methodCode,productId:j.productId});
 async function owned(id){if(privateExecution&&id!==privateExecution.jobId)throw paidReportError('QA_REPORT_EXECUTION_JOB_SCOPE_REQUIRED');const j=await store.job(id,owner);if(!j)throw paidReportError('REPORT_JOB_UNAVAILABLE',404);if(commerceEnvironment(context.env)==='LIVE'){if(j.reportCommercialRelease)requireCommercialReportJob(context.env,j,{allowExpired:/^REFUND/.test(j.state)});else requireP9Job(context.env,j);}return j;}
 async function execute(id){let j=await owned(id),adapter=privateExecution?qaReportPurchaseAdapter(context.env,j.productId,null):registry[j.methodCode];if(privateExecution&&(!adapter||j.r6ExecutionStarted||j.r6ExecutionStopped||j.inFlightStage||j.stageIndex>0||TERMINAL_PAID_STATES.includes(j.state)))throw paidReportError('QA_REPORT_EXECUTION_ONCE_ONLY');if(!privateExecution&&!adapter?.p8Admitted&&!isAstR6AuthoringAdapter(adapter))throw paidReportError('METHOD_DELIVERY_ADAPTER_NOT_ADMITTED');if(isAstR6AuthoringAdapter(adapter)&&(j.r6ExecutionStopped||j.inFlightStage||j.stageIndex>0||/^REFUND/.test(j.state))&&!TERMINAL_PAID_STATES.includes(j.state))return j;if(TERMINAL_PAID_STATES.includes(j.state)){if(j.state==='DELIVERED')await adapter.verifyDelivered(context,j,j.output);else await verifyPaidReportRefundTerminal(store,j);return j;}j=await store.claim(j);
  const workerContext=paidReportWorkerContext(context,j,clock);
  try{
   if(j.reportCommercialRelease)await assertCommercialReportPaidJob(workerContext.env,j,{allowRefund:/^REFUND/.test(j.state)});
   if(privateExecution)j=(await completeQaReportExecutionAdmission(context,workerContext,j)).job;
   const reconciliation=await reconcilePaidReportDurableTruth(workerContext,j,adapter);
   if(privateExecution&&['RESUME_FROM_PERSISTED_PROVIDER_OUTPUT','RESUME_RENDER_ONLY','RESUME_RELEASE_ONLY'].includes(reconciliation.decision))throw paidReportError('QA_REPORT_EXECUTION_RESUME_NOT_ALLOWED');
   if(reconciliation.decision==='DO_NOT_RECLAIM')throw paidReportError('REPORT_GENERATION_LOCK_BUSY');
   if(reconciliation.decision==='STORAGE_INTEGRITY_FAILURE'){await store.incident(j,'STORAGE_INTEGRITY_FAILURE','STORAGE_INTEGRITY_FAILURE');return await store.update(j,{reconciliationHold:'STORAGE_INTEGRITY_FAILURE',dueAt:clock()+PAID_REPORT_POLICY.recoveryLease});}
   if(reconciliation.decision==='PROVIDER_RECONCILIATION_REQUIRED'&&!/^REFUND/.test(j.state)){await store.incident(j,'PROVIDER_UNKNOWN','PROVIDER_OUTCOME_UNCERTAIN');if(clock()-j.createdAt>=PAID_REPORT_POLICY.maxLifecycleAge)j=await store.update(j,{state:'REFUND_REQUIRED',dueAt:clock()});else j=await store.update(j,{state:'PROVIDER_RECONCILIATION_REQUIRED',dueAt:clock()+PAID_REPORT_POLICY.recoveryLease});return j;}
   if(!/^REFUND/.test(j.state)&&['RESUME_FROM_PERSISTED_PROVIDER_OUTPUT','RESUME_RENDER_ONLY','RESUME_RELEASE_ONLY'].includes(reconciliation.decision)){const output=await adapter.resumeFrom(workerContext,j,reconciliation.decision);j=await store.update(j,{output,stageIndex:2,inFlightStage:null,state:j.state==='PROVIDER_RECONCILIATION_REQUIRED'?'AUTOMATIC_RECOVERY':j.state});}
   if(reconciliation.decision==='SAFE_TO_RECLAIM_PRE_PROVIDER_LOCK'&&j.inFlightStage==='generate')j=await store.update(j,{inFlightStage:null,state:j.state==='PROVIDER_RECONCILIATION_REQUIRED'?'AUTOMATIC_RECOVERY':j.state});
   const existing=await adapter.reconcile(workerContext,j);
   if(existing){const refund=await store.db.prepare('SELECT * FROM paid_report_refunds WHERE job_id=?').bind(j.jobId).first();if(refund){if(j.refundSubmitted||refund.stripe_refund_id||refund.state==='REFUNDED'){await store.incident(j,'REFUND_DELIVERY_CONFLICT','REFUND_DELIVERY_CONFLICT');j=await store.update(j,{state:'REFUND_RECONCILIATION_REQUIRED',refundDeliveryConflict:true,dueAt:clock()+PAID_REPORT_POLICY.refundLease});return j;}await store.assertCurrent(j);await store.db.prepare("UPDATE paid_report_refunds SET state='CANCELED_DELIVERED',updated_at=? WHERE job_id=? AND stripe_refund_id IS NULL").bind(clock(),j.jobId).run();}await adapter.verifyDelivered(workerContext,j,existing);j=await store.update(j,{state:'DELIVERED',output:existing,reportId:existing.reportId,dueAt:clock()});await store.resolveIncidents(j);event('DELIVERED',j);return j;}
   if(/^REFUND/.test(j.state)){j=await runPaidReportRefund({store,job:j,adapter,context:workerContext,transport:refundTransport});return j;}
   if(j.state==='PROVIDER_RECONCILIATION_REQUIRED'){await store.incident(j,'PROVIDER_UNKNOWN','PROVIDER_RECONCILIATION_REQUIRED');if(clock()-j.createdAt>=PAID_REPORT_POLICY.maxLifecycleAge)j=await store.update(j,{state:'REFUND_REQUIRED',dueAt:clock()});else j=await store.update(j,{dueAt:clock()+PAID_REPORT_POLICY.recoveryLease});return j;}
   if(clock()-j.createdAt>=PAID_REPORT_POLICY.maxLifecycleAge){j=await store.update(j,{state:'REFUND_REQUIRED',dueAt:clock()});return j;}
   if(j.inFlightStage==='generate'){
    const recovered=await adapter.recoverCheckpoint?.(workerContext,j,'generate');
    if(recovered)j=await store.update(j,{output:recovered,stageIndex:2,inFlightStage:null});
    else{await store.incident(j,'PROVIDER_UNKNOWN','PROVIDER_OUTCOME_UNCERTAIN');j=await store.update(j,{state:'PROVIDER_RECONCILIATION_REQUIRED',dueAt:clock()+PAID_REPORT_POLICY.recoveryLease});return j;}
   }
   if(j.state==='AUTOMATIC_RECOVERY'||j.state==='DELIVERY_RESCUE')j=await store.update(j,{state:states[j.stageIndex],dueAt:clock()+PAID_REPORT_POLICY.generationLease});
   for(let i=j.stageIndex;i<methods.length;i++){
    if(j.state!==states[i])j=await store.update(j,{state:states[i]});event(i===1?'GENERATION_STARTED':i===4?'RENDER_STARTED':'DELIVERY_CHECKPOINT',j);
    j=await store.update(j,{inFlightStage:methods[i]});
    const output=await withPaidReportLeaseHeartbeat({store,job:j,work:()=>adapter[methods[i]](workerContext,j,j.output)});
    // Lifecycle SQL carries references only. Content/authority remain in existing
    // method and immutable artifact stores, never duplicated in generic job rows.
    if(!output||Object.keys(output).some(k=>!['personId','locale','reportId','artifactRef','snapshotDigest','outputDigest','checkpointRef'].includes(k)))throw paidReportError('ADAPTER_OPAQUE_OUTPUT_REQUIRED');
    // Method owner outputs are saved before advancing. A retry reuses the saved
    // result rather than repeating successful provider/renderer stages.
    j=await store.update(j,{output,stageIndex:i+1,inFlightStage:null,dueAt:clock()+PAID_REPORT_POLICY.generationLease});
    if(typeof crashAfter==='function')await crashAfter(methods[i],j);
    if(crashAfter===methods[i])throw Object.assign(Error('QA_PROCESS_CRASH'),{qaCrash:true});
   }
   await adapter.verifyDelivered(workerContext,j,j.output);j=await store.update(j,{state:'DELIVERED',reportId:j.output.reportId,dueAt:clock()});await store.resolveIncidents(j);event('DELIVERED',j);return j;
  }catch(error){if(error.qaCrash)throw error;const f=classifyReportFailure(error);await store.incident(j,f.class,f.code);event('DELIVERY_FAILURE',j);
   if(privateExecution||isAstR6AuthoringAdapter(adapter)){j=await store.update(j,{...(f.class==='PROVIDER_UNKNOWN'&&j.state==='GENERATING'?{state:'PROVIDER_RECONCILIATION_REQUIRED'}:{}),r6ExecutionStopped:true,lastFailure:f,dueAt:clock()+PAID_REPORT_POLICY.maxLifecycleAge});return j;}
   if(/^REFUND/.test(j.state)){j=await store.update(j,{lastFailure:f,dueAt:clock()+PAID_REPORT_POLICY.refundLease});return j;}
   if(f.class==='PROVIDER_UNKNOWN')j=await store.update(j,{state:'PROVIDER_RECONCILIATION_REQUIRED',lastFailure:f,dueAt:clock()+PAID_REPORT_POLICY.recoveryLease});
   else if(!f.retry||adapter.recoveryEligible?.(f,j)===false)j=await store.update(j,{state:'REFUND_REQUIRED',lastFailure:f,dueAt:clock()});
   else if(j.attempts<adapter.recoveryPolicy.maximumAttempts)j=await store.update(j,{state:'AUTOMATIC_RECOVERY',inFlightStage:null,attempts:j.attempts+1,lastFailure:f,dueAt:clock()+PAID_REPORT_POLICY.recoveryLease});
   else if(adapter.recoveryPolicy.rescue&&!j.rescueUsed)j=await store.update(j,{state:'DELIVERY_RESCUE',inFlightStage:null,rescueUsed:true,lastFailure:f,dueAt:clock()+PAID_REPORT_POLICY.rescueLease});
   else j=await store.update(j,{state:'REFUND_REQUIRED',lastFailure:f,dueAt:clock()});return j;
  }finally{await store.unclaim(j);}
 }
 return {store,work:execute,async status(id){const j=await owned(id);if(j.state==='DELIVERED')await registry[j.methodCode].verifyDelivered(context,j,j.output);if(j.state==='REFUNDED')await verifyPaidReportRefundTerminal(store,j);return customerReportStatus(j);},async scanDueJobs(){return (await store.due()).filter(j=>j.ownerAccountId===owner);},async claimDueJob(id){return store.claim(await owned(id));},async reconcileJob(id){return execute(id);},async advanceOrEscalate(){const out=[];for(const j of await this.scanDueJobs())out.push(await execute(j.jobId));await store.pruneReadiness();return out;}};
}
