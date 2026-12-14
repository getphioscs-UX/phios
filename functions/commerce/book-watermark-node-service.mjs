import {renderBookPurchaseWatermark} from './book-watermark-pdf-node.mjs';
import {readOwnedBookWatermarkJob as ownedJob,bookWatermarkJobIdentity as identity,privateBookWatermarkOutputMatches as outputMatches,bookWatermarkDispatchPayload} from './book-commerce-store.js';
import {verifyHmacHex} from './commerce-crypto.js';
import {verifiedBookSourceHead} from './book-product-registry.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function serviceReady(env){if(env.PHIOS_BOOK_WATERMARK_NODE_ENABLED!=='true'||!globalThis.process?.versions?.node||!env.RUNTIME_DB?.prepare||!env.BOOKS?.head||!env.BOOKS?.put||!env.BOOK_ACCESS_TOKEN_SECRET)fail('BOOK_WATERMARK_NODE_SERVICE_NOT_READY');}
// Called by the original external watermark service. No HTTP purchaser/Context,
// order or grant is accepted as authority and no entitlement is created here.
export async function executeBookWatermarkServiceJob(env,jobId){
 serviceReady(env);if(!/^wm_[A-Za-z0-9_-]{1,160}$/.test(jobId||''))fail('BOOK_WATERMARK_JOB_REQUIRED');
 const current=await ownedJob(env,jobId),existing=await env.BOOKS.head(current.job.destination_object_key);
 if(existing){if(!outputMatches(existing,current))fail('BOOK_WATERMARK_IMMUTABLE_OUTPUT_CONFLICT');if(identity(await ownedJob(env,jobId))!==identity(current))fail('BOOK_WATERMARK_SOURCE_OR_RIGHTS_CHANGED');return{status:'completed',jobId,destinationObjectKey:current.job.destination_object_key,cacheHit:true};}
 const bucket=env[current.source.binding];if(!bucket?.get||!bucket?.head)fail('BOOK_WATERMARK_PRIVATE_SOURCE_BINDING_REQUIRED');
 const head=await bucket.head(current.source.objectKey);if(!verifiedBookSourceHead(current.job.product_id,current.source,head))fail('BOOK_WATERMARK_SOURCE_IDENTITY_MISMATCH');
 const object=await bucket.get(current.source.objectKey);if(!object?.arrayBuffer)fail('BOOK_WATERMARK_SOURCE_UNAVAILABLE');
 const result=await renderBookPurchaseWatermark({sourceBytes:new Uint8Array(await object.arrayBuffer()),source:current.source,sourceHead:head,watermark:current.watermark,destinationObjectKey:current.job.destination_object_key});
 if(identity(await ownedJob(env,jobId))!==identity(current))fail('BOOK_WATERMARK_SOURCE_OR_RIGHTS_CHANGED');
 // Native R2 conditional PUT: the service cannot replace an existing rendition.
 const saved=await env.BOOKS.put(current.job.destination_object_key,result.bytes,{onlyIf:new Headers({'If-None-Match':'*'}),httpMetadata:result.httpMetadata,customMetadata:result.customMetadata,sha256:Uint8Array.from(result.contentSha256.match(/../g),x=>parseInt(x,16)).buffer});
 if(!saved&&!outputMatches(await env.BOOKS.head(current.job.destination_object_key),current))fail('BOOK_WATERMARK_IMMUTABLE_OUTPUT_CONFLICT');
 if(identity(await ownedJob(env,jobId))!==identity(current))fail('BOOK_WATERMARK_SOURCE_OR_RIGHTS_CHANGED');
 return {status:'completed',jobId,destinationObjectKey:current.job.destination_object_key,cacheHit:false};
}
export async function handleBookWatermarkServiceRequest(request,env){
 try{serviceReady(env);const configured=new URL(env.BOOK_WATERMARK_SERVICE_URL),url=new URL(request.url);
 if(configured.protocol!=='https:'||configured.username||configured.password||configured.pathname!=='/'||configured.search||configured.hash||String(env.BOOK_WATERMARK_SERVICE_TOKEN||'').length<32||request.method!=='POST'||url.pathname!=='/jobs'||url.origin!==configured.origin||url.search||!env.BOOK_WATERMARK_SERVICE_TOKEN)fail('BOOK_WATERMARK_SERVICE_ROUTE_REQUIRED');
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')fail('BOOK_WATERMARK_SERVICE_JSON_REQUIRED');
 const reader=request.body?.getReader();if(!reader)fail('BOOK_WATERMARK_SERVICE_JSON_REQUIRED');const chunks=[];let size=0;try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>16384)fail('BOOK_WATERMARK_SERVICE_INPUT_TOO_LARGE');chunks.push(part.value);}}finally{await reader.cancel().catch(()=>{});}const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes),timestamp=Number(request.headers.get('x-phios-timestamp'));
 if(!Number.isInteger(timestamp)||Math.abs(Math.floor(Date.now()/1000)-timestamp)>300||!await verifyHmacHex(env.BOOK_WATERMARK_SERVICE_TOKEN,`${timestamp}.${raw}`,request.headers.get('x-phios-signature'),'watermark-service'))fail('BOOK_WATERMARK_SERVICE_SIGNATURE_REQUIRED');
 const p=JSON.parse(raw),current=await ownedJob(env,p.jobId),expected=bookWatermarkDispatchPayload(current,env.PHIOS_PUBLIC_ORIGIN);
 if(!equal(p,expected))fail('BOOK_WATERMARK_SERVICE_PAYLOAD_MISMATCH');
 return Response.json(await executeBookWatermarkServiceJob(env,p.jobId),{headers:{'Cache-Control':'no-store'}});
 }catch(error){return Response.json({status:'failed',errorCode:error.code||'BOOK_WATERMARK_SERVICE_REJECTED'},{status:error.status||503,headers:{'Cache-Control':'no-store'}});}
}
