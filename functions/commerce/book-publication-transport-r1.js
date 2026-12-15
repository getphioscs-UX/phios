import {hmacHex,verifyHmacHex,sha256Hex} from './commerce-crypto.js';
export const BOOK_PUBLICATION_VERSION='BOOK_PUBLICATION_BROWSER_R1';
export const BOOK_PUBLICATION_MESSAGE_VERSION='BOOK_PUBLICATION_PAID_JOB_R1';
const fail=()=>{throw Object.assign(Error('BOOK_PUBLICATION_TRANSPORT_NOT_READY'),{code:'BOOK_PUBLICATION_TRANSPORT_NOT_READY',status:503});};
export async function requireBookPublicationTransportReadiness(env){
 const head=env.CF_PAGES_COMMIT_SHA||env.PHIOS_DEPLOYED_SHA,key=env.BOOK_PUBLICATION_SERVICE_SECRET;
 if(env.PHIOS_BOOK_PUBLICATION_GATEWAY_ENABLED!=='true'||env.PHIOS_BOOK_PUBLICATION_COMPLETION_ENABLED!=='true'||env.PHIOS_ENVIRONMENT==='production'&&env.PHIOS_D1_MAINTENANCE_MODE!=='OFF'||env.PHIOS_BOOK_PUBLICATION_TRANSPORT!=='QUEUE_BROWSER_R1'||!env.BOOK_PUBLICATION_QUEUE?.send||!env.METHOD_REPORT_RENDERER?.fetch||String(key||'').length<32||!/^[a-f0-9]{40}$/.test(head||'')||[env.CF_PAGES_COMMIT_SHA,env.PHIOS_DEPLOYED_SHA].some(v=>v&&v!==head))fail();
 const tables=(await env.RUNTIME_DB?.prepare("SELECT name FROM sqlite_master WHERE type='table'").all())?.results||[],names=new Set(tables.map(x=>x.name));if(['commerce_products','commerce_checkout_attempts','commerce_purchases','digital_entitlements','commerce_watermark_jobs','commerce_receipts','commerce_webhook_events','commerce_customer_bindings','commerce_download_tokens','commerce_download_events'].some(name=>!names.has(name)))fail();
 const time=Math.floor(Date.now()/1000),signature=await hmacHex(key,`${time}.GET./book-publication/health.${head}`,'book-publication-health-r1');
 const r=await env.METHOD_REPORT_RENDERER.fetch(new Request('https://method-report-renderer.internal/book-publication/health',{headers:{'x-phios-head':head,'x-phios-timestamp':String(time),'x-phios-signature':signature}}));
 if(!r.ok||Number(r.headers.get('content-length')||0)>16384)fail();const reader=r.body?.getReader();if(!reader)fail();let raw='',bytes=0;const decoder=new TextDecoder();try{for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>16384)fail();raw+=decoder.decode(part.value,{stream:true});}}finally{await reader.cancel().catch(()=>{});}raw+=decoder.decode();const responseTime=Number(r.headers.get('x-phios-timestamp'));
 if(!Number.isInteger(responseTime)||Math.abs(Math.floor(Date.now()/1000)-responseTime)>300||!await verifyHmacHex(key,`${responseTime}.${raw}`,r.headers.get('x-phios-signature'),'book-publication-health-r1'))fail();let proof;try{proof=JSON.parse(raw);}catch{fail();}
 if(proof.version!==BOOK_PUBLICATION_VERSION||proof.ready!==true||proof.deploymentSha!==head||proof.gatewayOrigin!==env.BOOK_PUBLICATION_GATEWAY_ORIGIN||proof.databaseId!==env.PHIOS_BOOK_PUBLICATION_DATABASE_ID||proof.bookAccessKeySha256!==await sha256Hex(env.BOOK_ACCESS_TOKEN_SECRET||'')||proof.transport!=='QUEUE_BROWSER_R1')fail();return Object.freeze({version:proof.version,deploymentSha:head,transport:proof.transport});
}
export async function enqueueBookPublication(env,jobId){
 const proof=await requireBookPublicationTransportReadiness(env);if(!/^wm_[A-Za-z0-9_-]{1,160}$/.test(jobId||''))fail();
 await env.BOOK_PUBLICATION_QUEUE.send({version:BOOK_PUBLICATION_MESSAGE_VERSION,jobId,deploymentSha:proof.deploymentSha});return{status:'processing',jobId};
}
