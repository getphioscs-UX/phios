import {commercialReportsEnabled,requireCommercialReportRelease,commercialReportOrderBinding} from './report-commercial-admission-r1.js';
import {qaReportPurchaseAdapter,qaReportPurchaseReady,qaReportSourceReadinessDescriptor} from './qa-report-purchase-scope-r1.js';
import {isAstR6AuthoringAdapter} from './ast-r6-authoring-phase-adapter.js';
import {normalizePaidReportMethodInputs} from './paid-report-method-inputs.js';
import {personIdentity} from '../account/canonical-person-store.js';
import {PAID_REPORT_POLICY,paidReportError} from './paid-report-policy.js';
import {p9Policy,requireP9Owner} from './p9-canary-admission.js';
import {paidReportStateStore} from './paid-report-state-store.js';
import {PAID_REPORT_METHODS,paidReportMethodForProduct} from './paid-report-method-registry.js';
export function requireSharedPaidReportLocal(env){if(!['local','qa','preview'].includes(env?.PHIOS_ENVIRONMENT)){if(commercialReportsEnabled(env))requireCommercialReportRelease(env);else p9Policy(env,{allowExpired:true});}}
const states={PHIOS_SYSTEM:'SYSTEM_AUTO_REPAIRING',CUSTOMER_INPUT:'CUSTOMER_INPUT_REQUIRED',EXTERNAL_TEMPORARY_SERVICE:'TEMPORARY_SERVICE_RECOVERY',METHOD_SCOPE:'METHOD_SCOPE_ALTERNATIVE'};
export function readinessBlocker(error){const code=error.code||error.message;const responsibilityOwner=error.responsibilityOwner||(/PERSON_NOT_FOUND|BIRTH_|CONSENT|PLACE_|SUBJECT_SELECTION/.test(code)?'CUSTOMER_INPUT':/UNSUPPORTED|SCOPE/.test(code)?'METHOD_SCOPE':/TEMPORARY_PROVIDER|SERVICE_UNAVAILABLE/.test(code)?'EXTERNAL_TEMPORARY_SERVICE':'PHIOS_SYSTEM');return {blockerCode:code,blockerClass:responsibilityOwner,responsibilityOwner,state:states[responsibilityOwner]};}
export async function evaluatePaidReportReadiness(context,selection,{registry=PAID_REPORT_METHODS,clock=Date.now}={}){
 const sourceDescriptor=qaReportSourceReadinessDescriptor(context);if(sourceDescriptor)return evaluateFiniteBaziSourceReadiness(context,selection,sourceDescriptor,{registry,clock});
 requireSharedPaidReportLocal(context.env);const owner=personIdentity(context).userId,store=paidReportStateStore(context.env,clock),policy=context.env.STRIPE_ENVIRONMENT==='LIVE'&&!commercialReportsEnabled(context.env)?requireP9Owner(context.env,owner,{clock}):null,prior=selection.readinessId?await store.readiness(selection.readinessId,owner):policy?await store.readiness(policy.readinessId,owner):null;
 if(policy&&(selection.methodCode!=='BZR'||selection.personId!==policy.personId))throw paidReportError('P9_SUBJECT_OR_METHOD_DENIED',403);
 if(selection.readinessId&&!prior)throw paidReportError('REPORT_SETUP_UNAVAILABLE',404);
 const method=registry[selection.methodCode||prior?.methodCode];if(!method?.p8Admitted&&!isAstR6AuthoringAdapter(method))throw paidReportError('METHOD_DELIVERY_ADAPTER_NOT_ADMITTED');
 if(prior&&(selection.methodCode&&selection.methodCode!==prior.methodCode||selection.presentation&&JSON.stringify(selection.presentation)!==JSON.stringify(prior.presentation)))throw paidReportError('REPORT_SETUP_IDENTITY_INVALID');
 const release=commercialReportsEnabled(context.env)?requireCommercialReportRelease(context.env,method.productId,{clock}):null;if(release&&(release.product.adapterVersion!==method.version||!release.product.locales.includes((selection.presentation||prior?.presentation)?.reportLocale)))throw paidReportError('REPORT_RELEASE_ADAPTER_OR_LANGUAGE_REQUIRED');
 const methodInputs=normalizePaidReportMethodInputs(method.methodCode,selection.methodInputs);if(prior&&methodInputs!==undefined&&JSON.stringify(methodInputs)!==JSON.stringify(prior.methodInputs))throw paidReportError('REPORT_SETUP_IDENTITY_INVALID');
 const r=prior||{...(methodInputs?{methodInputs}:{}),readinessId:policy?.readinessId||'intent_'+crypto.randomUUID().replaceAll('-',''),ownerAccountId:owner,productId:method.productId,methodCode:method.methodCode,personId:selection.personId,presentation:selection.presentation,createdAt:clock(),attempts:0};
 if(!r.personId||r.personId!== (selection.personId||r.personId)||r.productId!==method.productId)throw paidReportError('REPORT_SETUP_IDENTITY_INVALID');
 if(!r.presentation||Object.keys(r.presentation).some(k=>!['reportLocale','reportLanguageMode'].includes(k)))throw paidReportError('REPORT_PRESENTATION_REQUIRED',422);
 if(!method.supportedPresentations.includes(r.presentation?.reportLocale)||r.presentation.reportLanguageMode!==(r.presentation.reportLocale==='bilingual'?'BILINGUAL':'SINGLE'))throw paidReportError('REPORT_PRESENTATION_REQUIRED',422);
 if(release)r.reportCommercialRelease=commercialReportOrderBinding(context.env,r.productId,r.presentation,{clock});
 r.updatedAt=clock();r.expiresAt=clock()+PAID_REPORT_POLICY.readinessRetention;r.attempts++;
 try{const checks=await method.readiness(context,r);Object.assign(r,checks);const authoring=isAstR6AuthoringAdapter(method);const required=authoring?['inputValid','calculationReady','authorityReady','authoringReady']:['inputValid','calculationReady','authorityReady','publicationPreflightReady','rendererReady','productionConfigReady','commercialProductReady'];const failed=required.find(k=>checks[k]!==true);if(failed)throw paidReportError(failed.toUpperCase()+'_NOT_READY');r.state=authoring?'READY_FOR_AUTHORIZED_AUTHORING':'READY_TO_PAY';r.blockerCode=null;r.blockerClass=null;r.responsibilityOwner=null;await store.resolveIncidents(r);}catch(error){Object.assign(r,readinessBlocker(error));if(r.responsibilityOwner==='PHIOS_SYSTEM'&&r.attempts>=PAID_REPORT_POLICY.readinessAttempts){r.state='ESCALATED_READINESS_INCIDENT';await store.incident(r,'PREPAYMENT_READINESS',r.blockerCode);}}
 await store.saveReadiness(r);return r;
}
export async function requirePaidReportCheckout(context,{productId,readinessId,presentation},{registry=PAID_REPORT_METHODS,clock=Date.now}={}){
 requireSharedPaidReportLocal(context.env);const owner=personIdentity(context).userId;if(context.env.STRIPE_ENVIRONMENT==='LIVE'&&!commercialReportsEnabled(context.env))requireP9Owner(context.env,owner,{clock});const r=await paidReportStateStore(context.env,clock).readiness(readinessId||'',owner),adapter=qaReportPurchaseAdapter(context.env,productId,Object.values(registry).find(a=>a.productId===productId));const privateQa=qaReportPurchaseReady(context.env,r);
 if(!r||!privateQa&&(!adapter?.p8Admitted||r.state!=='READY_TO_PAY')||r.productId!==productId||r.methodCode!==adapter.methodCode||r.expiresAt<=clock()||r.presentation.reportLocale!==presentation.reportLocale||r.presentation.reportLanguageMode!==presentation.reportLanguageMode)throw paidReportError('PAID_REPORT_READINESS_REQUIRED',409);
 // Current server person/config is checked again; old READY bytes cannot admit a changed subject.
 const current=await adapter.readiness(context,r);if(current.personVersion!==r.personVersion||current.inputDigest!==r.inputDigest||current.authorityDigest!==r.authorityDigest||(privateQa&&isAstR6AuthoringAdapter(adapter)?['inputValid','calculationReady','authorityReady','authoringReady']:['inputValid','calculationReady','authorityReady','publicationPreflightReady','rendererReady','productionConfigReady','commercialProductReady']).some(k=>current[k]!==true))throw paidReportError('PAID_REPORT_READINESS_STALE');return r;
}
export function customerReportSetup(r,clock=Date.now){return {...customerReportStatus(r.expiresAt<=clock()?{...r,state:'SYSTEM_AUTO_REPAIRING'}:r),selection:{methodCode:r.methodCode,productId:r.productId,personId:r.personId,presentation:r.presentation}};}
export async function readPaidReportReadiness(context,id){requireSharedPaidReportLocal(context.env);const r=await paidReportStateStore(context.env).readiness(id,personIdentity(context).userId);if(!r)throw paidReportError('REPORT_SETUP_UNAVAILABLE',404);return customerReportSetup(r);}
export function customerReportStatus(r){const details=/TIME/.test(r.blockerCode||'')?['Please confirm your birth time in your saved person details so we can calculate the selected report. Your other information is saved.','请在已保存的人物资料中确认出生时间，以便计算所选报告；其他资料已保存。']:/PLACE/.test(r.blockerCode||'')?['Please confirm your birth place in your saved person details so we can calculate the selected report. Your other information is saved.','请在已保存的人物资料中确认出生地点，以便计算所选报告；其他资料已保存。']:/CONSENT/.test(r.blockerCode||'')?['Please review the method permission for your selected person before we prepare this report. Your information is saved.','请先核对所选人物的方法授权，再准备报告；资料已保存。']:['Please review the required birth details for your selected person before we prepare this report. Your other information is saved.','请核对所选人物的必要出生资料，再准备报告；其他资料已保存。'];const pair=r.state==='READY_TO_PAY'?['Your report setup is ready. You can continue to payment.','报告准备检查已完成，可以继续付款。']:r.state==='CUSTOMER_INPUT_REQUIRED'?details:r.state==='METHOD_SCOPE_ALTERNATIVE'?['This report does not support the selected details. Please choose another available option.','此报告不支持所选资料，请选择其他可用选项。']:r.state==='DELIVERED'?['Your report is ready.','报告已准备完成。']:r.state==='REFUNDED'?['Refund completed.','退款已完成。']:/^REFUND/.test(r.state)?['We could not complete your report. Your payment is being refunded.','报告未能完成，付款正在退款处理。']:['Your report setup is saved. We are resolving a temporary issue. No action is needed from you.','报告设置已保存，我们正在处理暂时的问题；你无需重复操作。'];return {id:r.jobId||r.readinessId,status:r.state==='CUSTOMER_INPUT_REQUIRED'?'DETAIL_REQUIRED':r.state==='READY_TO_PAY'?'READY':r.state==='DELIVERED'?'READY':/^REFUND/.test(r.state)?'REFUND':'PREPARING',message:pair[0],messageZh:pair[1],customerActionRequired:r.state==='CUSTOMER_INPUT_REQUIRED'||r.state==='READY_TO_PAY'};}

// Server-owned checkout receipt: opaque subject/version/source references only.
// It survives input edits or readiness pruning while an asynchronous payment settles.
export function paidReportSubjectSnapshot(r){
 const s={methodCode:r?.methodCode,personId:r?.personId,personVersion:r?.personVersion,inputDigest:r?.inputDigest,authorityDigest:r?.authorityDigest};
 if(typeof s.methodCode!=='string'||!/^[A-Z]{2,8}$/.test(s.methodCode)||typeof s.personId!=='string'||!s.personId||s.personId.length>200||!Number.isSafeInteger(s.personVersion)||s.personVersion<1||['inputDigest','authorityDigest'].some(k=>typeof s[k]!=='string'||!s[k]||s[k].length>512))throw paidReportError('PAID_REPORT_SUBJECT_SNAPSHOT_INVALID',409);
 if(r?.reportCommercialRelease!==undefined)s.reportCommercialRelease=structuredClone(r.reportCommercialRelease);
 if(r?.methodInputs!==undefined)s.methodInputs=normalizePaidReportMethodInputs(s.methodCode,r.methodInputs);
 return Object.freeze(s);
}

// Exact source-only scope, reached through the original authenticated Account
// API. No incident repair, paid job, Provider, checkout or release is issued here.
async function evaluateFiniteBaziSourceReadiness(context,selection,d,{registry,clock}){
 const deny=()=>{throw paidReportError('QA_REPORT_SOURCE_READINESS_SELECTION_REQUIRED',409);};
 if(!selection||Object.keys(selection).some(k=>!['methodCode','personId','presentation','readinessId'].includes(k))||selection.methodCode!=='BZR'||selection.personId!==d.personId||selection.readinessId&&selection.readinessId!==d.readinessId||JSON.stringify(selection.presentation)!==JSON.stringify({reportLocale:'bilingual',reportLanguageMode:'BILINGUAL'})||personIdentity(context).userId!==d.ownerAccountId)deny();
 const adapter=registry.BZR;if(adapter!==PAID_REPORT_METHODS.BZR)deny();
 const store=paidReportStateStore(context.env,clock),prior=await store.readiness(d.readinessId,d.ownerAccountId);
 const keys=['ownerAccountId','personId','personVersion','productId','methodCode','readinessId','inputDigest','authorityDigest','preparedDigest','sourceDigest','packDigest','finalHead','fullCiReceiptDigest','publicationPreflightDigest'];
 if(prior&&keys.some(k=>prior[k]!==d[k]))deny();
 const now=clock(),r={...Object.fromEntries(keys.map(k=>[k,d[k]])),presentation:{reportLocale:'bilingual',reportLanguageMode:'BILINGUAL'},createdAt:prior?.createdAt??now,updatedAt:now,expiresAt:Math.min(d.expiresAt,now+PAID_REPORT_POLICY.readinessRetention),attempts:(prior?.attempts||0)+1};
 const checks=await adapter.readiness(context,r),required=['inputValid','calculationReady','authorityReady','publicationPreflightReady','rendererReady','productionConfigReady','commercialProductReady'];
 if(required.some(k=>checks[k]!==true)||['personVersion','inputDigest','authorityDigest'].some(k=>checks[k]!==d[k]))throw paidReportError('QA_REPORT_SOURCE_READINESS_NOT_READY');
 Object.assign(r,checks,{state:'READY_TO_PAY',blockerCode:null,blockerClass:null,responsibilityOwner:null});
 // The route's exact SQL facade independently revalidates the live source and
 // current authenticated Person immediately before this single existing write.
 await store.saveReadiness(r);return r;
}
