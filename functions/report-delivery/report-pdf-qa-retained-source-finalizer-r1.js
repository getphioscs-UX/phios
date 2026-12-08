import {PDFDocument,PDFName,PDFRawStream} from 'pdf-lib';
import {createHash} from 'node:crypto';
export const QA_RETAINED_PDF_PROTOCOL='REPORT-PDF-FINALIZATION-R1';
export const QA_RETAINED_PDF_PROFILE='BACKGROUND_JPEG_Q87_444_NO_RESIZE';
export const QA_RETAINED_PDF_MAX_BYTES=36*1024*1024;
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const hash=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
export const qaRetainedPdfAllowed=env=>env?.PHIOS_ENVIRONMENT==='qa'&&env.STRIPE_ENVIRONMENT==='QA'&&env.PHIOS_BZR_HISTORICAL_REPLAY_QA==='true'&&env.REPORT_PROVIDER_LIVE_ALLOWED!=='true';
const error=(code,status=422)=>Response.json({ok:false,error:code},{status,headers:{'Cache-Control':'private, no-store'}});
// Candidate for the existing private QA Renderer. Never re-encode a source
// under an empty-asset QA policy. This is a PROPOSED identity-retention
// implementation; it does not reproduce the legacy optimizer, which may
// produce a smaller structurally rewritten PDF even with no eligible images.
// C4 must explicitly admit this bounded QA policy before application.
export async function finalizeQaRetainedSourcePdf(request,env){
 if(!qaRetainedPdfAllowed(env))return error('QA_RETAINED_PDF_SCOPE_REQUIRED',403);
 if(new URL(request.url).hostname!=='report-pdf-finalizer.internal')return error('QA_RETAINED_PDF_PRIVATE_BINDING_REQUIRED',403);
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('multipart/form-data'))return error('QA_RETAINED_PDF_REQUEST_REQUIRED',400);
 try{
  if(Number(request.headers.get('content-length')||0)>QA_RETAINED_PDF_MAX_BYTES+100000)return error('QA_RETAINED_PDF_TOO_LARGE',413);
  let received=0;const boundedBody=request.body?.pipeThrough(new TransformStream({transform(chunk,controller){received+=chunk.byteLength;if(received>QA_RETAINED_PDF_MAX_BYTES+100000)throw Error('QA_RETAINED_PDF_TOO_LARGE');controller.enqueue(chunk);}}));
  const boundedRequest=new Request(request.url,{method:request.method,headers:request.headers,body:boundedBody,duplex:'half'});
  const form=await boundedRequest.formData();if([...form.keys()].length!==2||[...form.keys()].some(k=>!['pdf','metadata'].includes(k)))return error('QA_RETAINED_PDF_KEYS_INVALID',400);
  const file=form.get('pdf'),meta=form.get('metadata');if(!file||!meta||typeof meta==='string'||typeof file==='string'||file.type!=='application/pdf'||file.size<1000||file.size>QA_RETAINED_PDF_MAX_BYTES||meta.size>64000)return error('QA_RETAINED_PDF_TRANSFER_INVALID',413);
  const m=JSON.parse(await meta.text()),b=m.binding;if(Object.keys(m).some(k=>!['version','binding','bindingDigest','inputSHA256'].includes(k))||m.version!==QA_RETAINED_PDF_PROTOCOL||b?.environment!=='QA'||b.methodCode!=='BZR'||b.productId!=='COM-REPORT-BAZI-FULL'||['reportId','jobId','subjectId','ownerAccountId','orderId','purchaseId','publicationDigest','publicationVersion','artifactDigest','sourceMappingDigest'].some(k=>typeof b[k]!=='string'||!b[k]))return error('QA_RETAINED_PDF_BINDING_INVALID');
  const bindingDigest=await hash(new TextEncoder().encode(canonical(b)));if(bindingDigest!==m.bindingDigest)return error('QA_RETAINED_PDF_BINDING_HASH_MISMATCH');
  const bytes=new Uint8Array(await file.arrayBuffer()),inputSHA256=await hash(bytes);if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-'||inputSHA256!==m.inputSHA256)return error('QA_RETAINED_PDF_SOURCE_HASH_MISMATCH');
  const pdf=await PDFDocument.load(bytes,{updateMetadata:false,ignoreEncryption:false});if(pdf.isEncrypted||pdf.getPageCount()!==48)return error('QA_RETAINED_PDF_48_PAGE_SOURCE_REQUIRED');
  let images=0;for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream&&object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;
  // The returned object is the ORIGINAL immutable request Blob, not PDFDocument
  // save() output. Exact input/output bytes imply every parity invariant below.
  const outputHash=createHash('sha256'),reader=file.stream().getReader();for(;;){const {done,value}=await reader.read();if(done)break;outputHash.update(value);}const outputSHA256=outputHash.digest('hex');if(outputSHA256!==inputSHA256)return error('QA_RETAINED_PDF_SOURCE_CHANGED');
  const checks=Object.fromEntries(['pageCount','pageBoundaries','dynamicContentStreamsExact','extractedTextExactPerPage','fontPayloadSetUnchanged','fontNamesUnchanged','originalIdentityMetadataRetained','originalUnmodified','bookmarksExact','linksExact','protectedImagesUnchanged'].map(k=>[k,true]));
  const policy={methodCode:'BZR',quality:87,assets:[]},receipt={version:QA_RETAINED_PDF_PROTOCOL,methodCode:'BZR',bindingDigest,inputSHA256,outputSHA256,profile:QA_RETAINED_PDF_PROFILE,originalBytes:file.size,optimizedBytes:file.size,checks,providerCalls:0,commercialAdmissionGranted:false,downsampled:false,transparencyPreserved:true,criticalCalculationImagesPreserved:true,eligibleImageCount:0,protectedImageCount:images,protectedImageCountMethod:'INDIRECT_IMAGE_STREAM_OBJECTS; exact bytes also protect inline images',imageChanges:[],assetPolicySHA256:await hash(new TextEncoder().encode(canonical(policy))),outcome:'UNCHANGED_SOURCE_ALREADY_COMPACT_OR_NO_ELIGIBLE_IMAGE',implementation:'QA-PDF-RETAINED-SOURCE-1',scope:'QA_NEW_RENDER_IDENTITY_RETENTION_ONLY',compressionPerformed:false,legacyOptimizerExecuted:false,independentTextExtractionPerformed:false,parityWitness:{type:'EXACT_IMMUTABLE_INPUT_OUTPUT_BYTES',inputSHA256,outputSHA256,parsedPages:48,originalBlobReturned:true}};
  const result=new FormData();result.set('pdf',file,'retained-source.pdf');result.set('receipt',new Blob([JSON.stringify(receipt)],{type:'application/json'}),'receipt.json');return new Response(result,{headers:{'Cache-Control':'private, no-store','X-PHIOS-PDF-Finalizer':'QA-PDF-RETAINED-SOURCE-1'}});
 }catch(e){return e?.message==='QA_RETAINED_PDF_TOO_LARGE'?error('QA_RETAINED_PDF_TOO_LARGE',413):error('QA_RETAINED_PDF_PARSE_OR_VALIDATION_FAILED');}
}
