import {receiveBookPublicationGateway} from '../../functions/_lib/book-publication-gateway-r1.js';
import {sealBookPublicationCompletionBinding,receiveBookPublicationCompletion} from '../../functions/_lib/book-publication-completion-r1.js';
import {bookPublicationWorkerHealth,requireBookPublicationWorkerReady} from '../../functions/commerce/book-publication-health-r1.js';
export {bookPublicationWorkerHealth};
import puppeteer from '@cloudflare/puppeteer';
import {BOOK_WATERMARK_BROWSER_SOURCE} from './book-watermark-browser.generated.js';
import {hmacHex} from '../../functions/commerce/commerce-crypto.js';
import {BOOK_PUBLICATION_MESSAGE_VERSION} from '../../functions/commerce/book-publication-transport-r1.js';
const PATH='/api/book-publication-service',fail=code=>{throw Object.assign(Error(code),{code});};
async function signedPost(env,url,payload,fetcher){const raw=JSON.stringify(payload),time=Math.floor(Date.now()/1000),signature=await hmacHex(env.BOOK_PUBLICATION_SERVICE_SECRET,`${time}.${raw}`,'book-publication-service-r1');return fetcher(url,{method:'POST',headers:{'content-type':'application/json','x-phios-timestamp':String(time),'x-phios-signature':signature},body:raw,redirect:'error',signal:AbortSignal.timeout(15000)});}
async function gateway(env,origin,payload,fetcher){const r=await signedPost(env,origin+PATH,payload,fetcher),p=await r.json();if(!r.ok)fail(p.errorCode||'BOOK_PUBLICATION_GATEWAY_REJECTED');return p;}
async function notify(env,origin,payload,fetcher){const r=await signedPost(env,origin+'/api/book-publication-complete',{...payload,deploymentSha:env.PHIOS_DEPLOYED_SHA},fetcher);if(!r.ok)fail('BOOK_PUBLICATION_CALLBACK_NOT_CONFIRMED');}
// Queue messages are transport only. The existing SQL job/order/entitlement is
// reread by the gateway before source reads, each upload and final publication.
export async function runBookPublicationJob(env,message,{browserLauncher=puppeteer,fetcher=null}={}){
 sealBookPublicationCompletionBinding(env);
 fetcher=fetcher||((url,options)=>{const request=new Request(url,options);return new URL(url).pathname===PATH?receiveBookPublicationGateway({request,env}):receiveBookPublicationCompletion({request,env});});
 const origin=requireBookPublicationWorkerReady(env);if(!message||Object.keys(message).sort().join(',')!=='deploymentSha,jobId,version'||message.version!==BOOK_PUBLICATION_MESSAGE_VERSION||message.deploymentSha!==env.PHIOS_DEPLOYED_SHA||!/^wm_[A-Za-z0-9_-]{1,160}$/.test(message.jobId||''))fail('BOOK_PUBLICATION_QUEUE_MESSAGE_REQUIRED');let browser,lease,publicationSaved=false;
 try{const info=await gateway(env,origin,{action:'INSPECT_JOB',jobId:message.jobId},fetcher);if(info.status==='completed'){await notify(env,origin,{jobId:message.jobId,status:'completed',destinationObjectKey:info.destinationObjectKey,outputSha256:info.outputSha256},fetcher);return{status:'completed',cacheHit:true};}if(info.head!==env.PHIOS_DEPLOYED_SHA||info.status!=='source_ready')fail('BOOK_PUBLICATION_SOURCE_REQUIRED');lease=info.lease;
  browser=await browserLauncher.launch(env.BROWSER);const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',r=>{const u=new URL(r.url());return u.origin===origin&&u.pathname===PATH?r.continue():r.abort();});await page.goto(origin+PATH+'?operation=frame&lease='+encodeURIComponent(lease));await page.addScriptTag({content:BOOK_WATERMARK_BROWSER_SOURCE});
  const work=(async()=>{const output=await page.evaluate(async({origin,path,info})=>{const r=await fetch(origin+path+'?operation=source&lease='+encodeURIComponent(info.lease));if(!r.ok)throw Error('BOOK_PRIVATE_SOURCE_UNAVAILABLE');window.__phiosBook=await PHIOSBookWatermarkCore.renderBookPurchaseWatermarkCore({sourceBytes:new Uint8Array(await r.arrayBuffer()),source:info.source,sourceHead:info.sourceHead,watermark:info.watermark,destinationObjectKey:info.destinationObjectKey});const v=window.__phiosBook;return{outputSha256:v.contentSha256,outputBytes:v.bytes.length,pageCount:v.watermarkedPageCount};},{origin,path:PATH,info});
   const upload=await gateway(env,origin,{action:'BEGIN_UPLOAD',lease,...output},fetcher);lease=upload.lease;const parts=await page.evaluate(async({origin,path,lease,partBytes})=>{const parts=[];for(let start=0;start<window.__phiosBook.bytes.length;start+=partBytes){const r=await fetch(origin+path+'?operation=part&part='+String(parts.length+1)+'&lease='+encodeURIComponent(lease),{method:'PUT',body:window.__phiosBook.bytes.slice(start,start+partBytes),signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('BOOK_PRIVATE_UPLOAD_REJECTED');parts.push(await r.json());}return parts;},{origin,path:PATH,lease,partBytes:upload.partBytes});
   const r=await fetcher(origin+PATH+'?operation=complete&lease='+encodeURIComponent(lease),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({parts}),redirect:'error',signal:AbortSignal.timeout(60000)}),p=await r.json();if(!r.ok)fail(p.errorCode||'BOOK_PUBLICATION_COMPLETION_REJECTED');publicationSaved=true;try{await notify(env,origin,{jobId:message.jobId,status:'completed',destinationObjectKey:p.destinationObjectKey,outputSha256:p.outputSha256},fetcher);}catch{return{status:'publication_saved_callback_pending',providerCalls:0};}return{status:'completed',cacheHit:false,providerCalls:0};})();let timer;
  try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('BOOK_PUBLICATION_DEADLINE'),{code:'BOOK_PUBLICATION_DEADLINE'})),240000);})]);}finally{clearTimeout(timer);}
 }catch(error){if(!publicationSaved&&!['BOOK_PUBLICATION_ALREADY_PROCESSING','BOOK_WATERMARK_CURRENT_PURCHASE_REQUIRED'].includes(error.code)){try{await notify(env,origin,{jobId:message.jobId,status:'failed',errorCode:/^[A-Z0-9_]{1,100}$/.test(error.code||'')?error.code:'BOOK_PUBLICATION_FAILED'},fetcher);}catch{/* Persisted processing/output is retained for an owned recovery. */}}throw error;
 }finally{try{await browser?.close();}catch{}if(lease)try{await gateway(env,origin,{action:'CLOSE',lease},fetcher);}catch{/* Completed or expired leases cannot reopen authority. */}}
}
export async function consumeBookPublicationQueue(batch,env,options={}){for(const message of batch.messages){try{await runBookPublicationJob(env,message.body,options);}catch{/* No automatic publication/model retry; persisted owner state is retained. */}finally{message.ack();}}}

// Only this signed resource path is served on the publication custom domain.
// All legacy report rendering remains behind its original private binding.
export async function receiveBookPublicationWorkerRequest(request,env){
 let origin;try{origin=new URL(env.BOOK_PUBLICATION_GATEWAY_ORIGIN).origin;}catch{return null;}
 const u=new URL(request.url);if(u.origin!==origin)return null;
 if(u.pathname!==PATH)return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
 try{sealBookPublicationCompletionBinding(env);requireBookPublicationWorkerReady(env);return await receiveBookPublicationGateway({request,env});}
 catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});}
}
