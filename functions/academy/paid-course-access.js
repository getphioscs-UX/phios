import commercePreparation from '../../content/academy/academy-learning-runtime/registries/academy-commerce-proposals-v1.json';
import catalog from '../../content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json';
import {commerceEnvironment,commerceStripeProduct} from '../commerce/commerce-environment.js';
import {commerceProduct} from '../pws/commercial/stripe-product-registry.js';
import {normalizeVerifiedSymbolicAccountIdentity} from '../symbolic-method-persistence/symbolic-account-identity-v1.js';

const failure=(code,status=503)=>Object.assign(Error(code),{code,status});
export function paidAcademyCourse(courseId){
 const course=catalog.items.find(c=>c.id===courseId&&c.access==='PAID');
 if(!course)throw failure('ACADEMY_COURSE_NOT_FOUND',404);
 return course;
}
// Publication metadata only; identity, purchases and remaining access always
// come from the original persistent commerce tables, never an in-memory grant.
function mediaFor(env,course){
 let records;try{records=JSON.parse(env.PHIOS_ACADEMY_PRIVATE_VIDEO_MANIFEST||'{}');}catch{throw failure('ACADEMY_MEDIA_NOT_READY');}
 const media=records[course.id];
 if(!media||media.courseId!==course.id||media.publicationDecision!=='OWNER_ACCEPTED_PRIVATE_VIDEO'||!new RegExp('^'+course.id+'-VIDEO-v[1-9][0-9]*$').test(media.assetId||'')||!['en','zh-Hans'].every(l=>!media.versions?.[l]||validVersion(media.versions[l],course.id,l)))throw failure('ACADEMY_MEDIA_NOT_READY');
 if(!media.versions||Object.keys(media.versions).some(l=>!['en','zh-Hans'].includes(l)))throw failure('ACADEMY_MEDIA_NOT_READY');
 return media;
}
function validVersion(v,id,locale){
 const segment=locale==='zh-Hans'?'zh':'en';
 return v.locale===locale&&v.objectKey===`academy/${id}/${segment}/${v.version}/full.mp4`&&/^v[1-9][0-9]*$/.test(v.version||'')&&v.contentType==='video/mp4'&&/^[a-f0-9]{64}$/.test(v.sha256||'')&&Number.isSafeInteger(v.bytes)&&v.bytes>0&&Number.isFinite(v.durationSeconds)&&v.durationSeconds>0&&v.published===true;
}
function languageContract(course,locale){
 if(!['en','zh-Hans'].includes(locale))throw failure('ACADEMY_LANGUAGE_INVALID',422);
 const locales=course.includedVideoLocales;
 if(course.languageEntitlementStatus!=='OWNER_CONFIRMED'||!['SINGLE','PUBLISHED_BILINGUAL'].includes(course.languageEntitlementMode)||!Array.isArray(locales)||!locales.length||new Set(locales).size!==locales.length||locales.some(l=>!['en','zh-Hans'].includes(l))||!locales.includes(locale))throw failure('ACADEMY_LANGUAGE_RIGHTS_NOT_CONFIRMED');
 return course.languageEntitlementMode==='SINGLE'?[locale]:[...locales].sort();
}
async function requireMediaObject(env,course,media,locale){
 const v=media.versions[locale];if(!v||!env.MANUSCRIPTS?.head)throw failure('ACADEMY_MEDIA_NOT_READY');
 const head=await env.MANUSCRIPTS.head(v.objectKey);
 if(!head||typeof head.etag!=='string'||head.size!==v.bytes||head.httpMetadata?.contentType!=='video/mp4'||head.customMetadata?.sha256!==v.sha256||head.customMetadata?.courseId!==course.id||head.customMetadata?.locale!==locale)throw failure('ACADEMY_MEDIA_NOT_READY');
 return {...v,etag:head.etag};
}
export async function academyCheckoutBinding(env,courseId,locale,{currency='MYR'}={}){
 const course=paidAcademyCourse(courseId),locales=languageContract(course,locale);
 if(course.checkoutEnabled!==true)throw failure('ACADEMY_VIDEO_RELEASE_REQUIRED');
 if(course.languageEntitlementMode!=='SINGLE'||locales.length!==1)throw failure('ACADEMY_INDEPENDENT_LANGUAGE_PURCHASE_REQUIRED');
 const sale=commerceStripeProduct(commerceProduct(course.commerceProductCode),commerceEnvironment(env),currency,{locale});
 if(commercePreparation.proposals.find(p=>p.courseId===courseId)?.taxStatus!=='OWNER_CONFIRMED')throw failure('ACADEMY_TAX_TREATMENT_NOT_CONFIRMED');
 const media=mediaFor(env,course);
 if(course.videoPublicationDecision!=='OWNER_ACCEPTED_PRIVATE_VIDEO'||course.privateMediaRef!==media.assetId)throw failure('ACADEMY_MEDIA_NOT_READY');
 for(const l of locales)await requireMediaObject(env,course,media,l);
 return {version:'ACADEMY_PURCHASE_ACCESS_V2',courseId:course.id,mode:'SINGLE',locales:[locale],purchasedLocale:locale,currency:sale.currency,amountMinor:sale.amountMinor,priceId:sale.qaPriceId,stripeProductId:sale.qaProductId,languagePolicyVersion:'MULTILINGUAL-COMMERCIAL-ENTITLEMENT-R1',assetId:media.assetId};
}
function owner(context){const id=normalizeVerifiedSymbolicAccountIdentity(context.data?.symbolicAccountIdentity);if(!id)throw failure('ACADEMY_SIGN_IN_REQUIRED',401);return id.userId;}
export async function ownedAcademyCourses(context,clock=Date.now){
 const accountId=owner(context),db=context.env?.RUNTIME_DB;if(!db?.prepare)throw failure('ACADEMY_ACCOUNT_UNAVAILABLE');
 const result=await db.prepare(`SELECT e.product_id,e.entitlement_code,o.context_json,o.locale,o.amount_minor,o.currency,o.qa_price_id,o.environment
 FROM digital_entitlements e JOIN commerce_purchases p ON p.purchase_id=e.purchase_id
 JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id
 WHERE e.customer_id=?1 AND p.customer_id=?1 AND o.customer_id=?1
 AND e.product_id=p.product_id AND p.product_id=o.product_id
 AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?2)
 AND p.purchase_state='purchased' AND p.refunded_amount_minor=0 AND p.currency=o.currency AND p.amount_minor=o.amount_minor
 AND o.review_required=0 AND o.order_state='FULFILLED' AND o.environment=?3`).bind(accountId,new Date(clock()).toISOString(),commerceEnvironment(context.env)).all();
 const courses=[];
 for(const c of catalog.items.filter(c=>c.access==='PAID'))for(const row of result.results||[]){
  if(row.product_id!==c.commerceProductCode||row.entitlement_code!==`ACADEMY_${c.id.slice(3).replaceAll('-','_')}_VIDEO`)continue;
  let grant;try{grant=JSON.parse(row.context_json).academyAccess;}catch{continue;}
  if(!['ACADEMY_PURCHASE_ACCESS_V1','ACADEMY_PURCHASE_ACCESS_V2'].includes(grant?.version)||grant.courseId!==c.id||!['SINGLE','PUBLISHED_BILINGUAL'].includes(grant.mode)||!Array.isArray(grant.locales)||!grant.locales.length||new Set(grant.locales).size!==grant.locales.length||grant.locales.some(l=>!['en','zh-Hans'].includes(l))||grant.mode==='SINGLE'&&(grant.locales.length!==1||grant.locales[0]!==(grant.version==='ACADEMY_PURCHASE_ACCESS_V2'?grant.purchasedLocale:row.locale))||!new RegExp('^'+c.id+'-VIDEO-v[1-9][0-9]*$').test(grant.assetId||''))continue;
  if(grant.version==='ACADEMY_PURCHASE_ACCESS_V1'){if(row.currency!=='MYR'||row.amount_minor!==c.salesAmountMinor)continue;}
  else{if(grant.mode!=='SINGLE'||grant.languagePolicyVersion!=='MULTILINGUAL-COMMERCIAL-ENTITLEMENT-R1'||grant.currency!==row.currency||grant.amountMinor!==row.amount_minor||grant.priceId!==row.qa_price_id||!/^price_[A-Za-z0-9]+$/.test(grant.priceId||'')||!/^prod_[A-Za-z0-9]+$/.test(grant.stripeProductId||''))continue;let sale;try{sale=commerceStripeProduct(commerceProduct(c.commerceProductCode),row.environment,row.currency,{locale:grant.purchasedLocale,priceId:row.qa_price_id});}catch{continue;}if(sale.amountMinor!==row.amount_minor||sale.qaProductId!==grant.stripeProductId)continue;}
  const existing=courses.find(x=>x.courseId===c.id);if(existing){if(existing.assetId!==grant.assetId)continue;existing.locales=[...new Set([...existing.locales,...grant.locales])].sort();}else courses.push({courseId:c.id,title:{en:c.titleEn,'zh-Hans':c.titleZh},locales:[...grant.locales],assetId:grant.assetId,href:'/academy/?course='+c.id});
 }
 return courses;
}
export async function academyPrivateVideo(context,clock=Date.now){
 const u=new URL(context.request.url),courseId=u.searchParams.get('course'),locale=u.searchParams.get('locale');
 if([...u.searchParams.keys()].some(k=>!['course','locale'].includes(k)))throw failure('ACADEMY_VIDEO_INPUT_INVALID',422);
 const rights=await ownedAcademyCourses(context,clock),right=rights.find(r=>r.courseId===courseId&&r.locales.includes(locale));if(!right)throw failure('ACADEMY_VIDEO_NOT_OWNED',403);
 const course=paidAcademyCourse(courseId),media=mediaFor(context.env,course);
 if(media.assetId!==right.assetId||course.privateMediaRef!==media.assetId||course.videoPublicationDecision!=='OWNER_ACCEPTED_PRIVATE_VIDEO')throw failure('ACADEMY_MEDIA_NOT_READY');
 const currentLocales=languageContract(course,locale);if(!currentLocales.includes(locale))throw failure('ACADEMY_LANGUAGE_RIGHTS_NOT_CONFIRMED');
 const v=await requireMediaObject(context.env,course,media,locale);
 const range=context.request.headers.get('range');let offset=0,length=v.bytes,status=200;
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||!m[1]&&!m[2])throw failure('ACADEMY_RANGE_INVALID',416);
  if(!m[1]){const suffix=Number(m[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)throw failure('ACADEMY_RANGE_INVALID',416);offset=Math.max(0,v.bytes-suffix);length=v.bytes-offset;}
  else{offset=Number(m[1]);let end=m[2]?Number(m[2]):v.bytes-1;if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(end)||offset>=v.bytes||end<offset)throw failure('ACADEMY_RANGE_INVALID',416);end=Math.min(end,v.bytes-1);length=end-offset+1;}status=206;}

 const headers={'Content-Type':'video/mp4','Content-Length':String(length),'Accept-Ranges':'bytes','Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
 if(status===206)headers['Content-Range']=`bytes ${offset}-${offset+length-1}/${v.bytes}`;
 if(context.request.method==='HEAD')return new Response(null,{status,headers});
 const object=await context.env.MANUSCRIPTS.get(v.objectKey,{...(status===206?{range:{offset,length}}:{}),onlyIf:{etagMatches:v.etag}});if(!object?.body)throw failure('ACADEMY_MEDIA_NOT_READY');
 return new Response(object.body,{status,headers});
}

export async function academyLearningProjection(context){
 const courses=await ownedAcademyCourses(context);
 for(const right of courses){right.playbackLocales=[];const c=paidAcademyCourse(right.courseId);for(const locale of right.locales)try{const binding=await academyCheckoutBinding(context.env,c.id,locale);if(binding.assetId===right.assetId)right.playbackLocales.push(locale);}catch{/* Purchase history remains visible while delivery is unavailable. */}}
 return courses;
}
