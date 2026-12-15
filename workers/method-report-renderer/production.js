import {requireCommercialReportRelease} from '../../functions/report-delivery/report-commercial-admission-r1.js';
import {bookPublicationWorkerHealth,consumeBookPublicationQueue,receiveBookPublicationWorkerRequest} from './book-publication-r1.js';
import puppeteer from '@cloudflare/puppeteer';
import {verifyBaziPublication} from './bazi-verification.js';
import {P9_BAZI_FIT_CODE} from './bazi-production-fit.generated.js';
export const P9_RENDERER_VERSION='P9-BZR-RENDERER-1';
function normalBaziReady(env){if(env.PHIOS_BAZI_PUBLICATION_ENABLED!=='true')return false;try{requireCommercialReportRelease(env,'COM-REPORT-BAZI-FULL');return true;}catch{return false;}}
export default {queue:(batch,env)=>consumeBookPublicationQueue(batch,env),async fetch(request,env){
 const bookResource=await receiveBookPublicationWorkerRequest(request,env);if(bookResource)return bookResource;
 if(!['method-report-renderer.internal','renderer.internal','report-pdf-finalizer.internal'].includes(new URL(request.url).hostname))return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
 if(new URL(request.url).pathname==='/book-publication/health')return bookPublicationWorkerHealth(request,env);
 if(request.method==='GET'&&new URL(request.url).pathname==='/health'){const ready=env.PHIOS_ENVIRONMENT==='production'&&(env.PHIOS_P9_RENDERER_ENABLED==='true'||normalBaziReady(env));return Response.json({ok:ready,status:ready?'ready':'unavailable',pdfTransferProtocol:'BZR-PDF-MULTIPART-1'},{status:ready?200:503,headers:{'cache-control':'no-store'}});}
 if(env.PHIOS_ENVIRONMENT!=='production'||request.method!=='POST'||!['/verify','/pdf'].includes(new URL(request.url).pathname)||env.PHIOS_P9_RENDERER_ENABLED!=='true'&&!normalBaziReady(env))return new Response(null,{status:404});
 try{if(Number(request.headers.get('content-length'))>8000000)return new Response(null,{status:413});const reader=request.body?.getReader();if(!reader)return new Response(null,{status:400});let size=0,raw='';const decoder=new TextDecoder();for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8000000){await reader.cancel();return new Response(null,{status:413});}raw+=decoder.decode(value,{stream:true});}const payload=JSON.parse(raw+decoder.decode());if(payload.method!=='BZR'||payload.publication?.fixture||payload.publication?.reviewOnly||payload.publication?.customerPublishable!==true)return new Response(null,{status:422});return await verifyBaziPublication(payload.publication,{...env,BAZI_BROWSER_FIT_CODE:P9_BAZI_FIT_CODE},puppeteer,{pdfResponse:new URL(request.url).pathname==='/pdf',expectedHtmlDigest:payload.expectedHtmlDigest,includePdf:payload.includePdf===true});}catch{return Response.json({ok:false,code:'BZR_RENDER_REJECTED'},{status:422});}
}};
