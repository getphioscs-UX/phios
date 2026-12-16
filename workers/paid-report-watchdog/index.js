import {commercialReportsEnabled,requireCommercialReportRelease,requireCommercialReportOrder,commercialReportServiceContext} from '../../functions/report-delivery/report-commercial-admission-r1.js';
import {purgeExpiredBusinessPrivateSources} from '../../functions/profile/business-private-workspace-r1.js';
import {sweepPaidReports,runSandboxPaidReportTick} from '../../functions/report-delivery/paid-report-watchdog.js';
import {p9Policy,requireP9Owner} from '../../functions/report-delivery/p9-canary-admission.js';
import {createPaidReportRefundTransport} from '../../functions/commerce/paid-report-refund-transport.js';
export async function runP9Watchdog(env){
 if(env.PHIOS_P9_WATCHDOG_ENABLED!=='true'||env.PHIOS_P9_WATCHDOG_SAFE_MODE!=='false')return {state:'SAFE_NO_OP',scanned:0};
 const p=p9Policy(env,{allowExpired:true});requireP9Owner(env,p.ownerAccountId,{allowExpired:true});
 // Provider authorization is rechecked by the actual producer. An expired G4
 // must not prevent the existing guarantee from progressing to conditional G5.
 const refundTransport=createPaidReportRefundTransport(env,{fetcher:fetch});
 const rows=await sweepPaidReports(env,{eligible:job=>job.ownerAccountId===p.ownerAccountId&&job.productId===p.product&&job.environment==='LIVE'&&job.personId===p.personId&&job.readinessId===p.readinessId,eligibleOrder:o=>o.customer_id===p.ownerAccountId&&o.product_id===p.product&&JSON.parse(o.context_json||'{}').p9Canary?.releaseCandidateDigest===p.releaseCandidateDigest,contextForOwner:owner=>{requireP9Owner(env,owner,{allowExpired:true});return {env,data:{symbolicAccountIdentity:{userId:owner,providerId:'P9_SERVER_SCHEDULER',verified:true,authenticated:true}},request:new Request('https://paid-report-watchdog.internal/scheduled')};},refundTransport});
 return {state:'SCANNED',scanned:rows.length};
}
export async function runCommercialReportWatchdog(env){
 if(env.PHIOS_COMMERCIAL_REPORT_WATCHDOG_ENABLED!=='true')return{state:'SAFE_NO_OP',scanned:0};
 const policy=requireCommercialReportRelease(env);if(env.PHIOS_D1_MAINTENANCE_MODE!=='OFF'||!env.RUNTIME_DB?.prepare||!env.PRIVATE_REPORTS?.get||!env.PRIVATE_REPORTS?.put)throw Error('COMMERCIAL_REPORT_WORKER_BINDINGS_REQUIRED');
 const products=new Set(policy.record.products.map(p=>p.productId));
 const rows=await sweepPaidReports(env,{eligible:job=>job.environment==='LIVE'&&products.has(job.productId)&&job.reportCommercialRelease?.releaseDigest===policy.digest,eligibleOrder:order=>{if(!products.has(order.product_id)||!JSON.parse(order.context_json||'{}').reportCommercialRelease)return false;requireCommercialReportOrder(env,order);return true;},contextForOwner:owner=>commercialReportServiceContext(env,owner),refundTransport:createPaidReportRefundTransport(env,{fetcher:fetch})});
 return{state:'SCANNED_COMMERCIAL_SQL_JOBS',scanned:rows.length};
}
export async function runScheduledReportTick(env){return commercialReportsEnabled(env)?runCommercialReportWatchdog(env):env.PHIOS_QA_PAID_REPORT_WATCHDOG_ENABLED==='true'?runSandboxPaidReportTick(env):runP9Watchdog(env);}
export default {async scheduled(controller,env,ctx){ctx.waitUntil(runScheduledReportTick(env));if(env.PHIOS_BUSINESS_SOURCE_RETENTION_ENABLED==='true')ctx.waitUntil(purgeExpiredBusinessPrivateSources(env));},fetch(){return new Response(null,{status:404});}};
