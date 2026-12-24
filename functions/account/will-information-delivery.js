import {draftApi} from './financial-will-draft-store.js';
import {requireSameOrigin} from './oidc-auth.js';
import {onRequestPost as prepareEstateInformation} from '../api/customer-estate-planning.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
function section(view,lang){
 return `<section lang="${lang}"><h1>${esc(view.title)}</h1><p>${esc(view.date)} · ${esc(view.currency)}</p><p>${esc(view.boundary)}</p><ul>${(view.reviewQuestions||[]).map(q=>`<li>${esc(q)}</li>`).join('')}</ul>${view.sections.map(s=>`<section><h2>${esc(s.title)}</h2><p>${esc(s.message||'')}</p><ul>${s.items.map(i=>`<li><strong>${esc(i.label)}</strong>${i.role?' · '+esc(i.role):''}${i.value!==null&&i.value!==undefined?' · '+esc(i.currency||view.currency)+' '+esc(i.value):''}${i.percentage!==null&&i.percentage!==undefined?' · '+esc(i.percentage)+'%':''}<p>${esc(i.instruction||'')}</p>${(i.details||[]).map(d=>`<p>${esc(d.label)}: ${esc(d.value)}</p>`).join('')}<p>${esc(i.documentLocation||'')}</p></li>`).join('')}</ul></section>`).join('')}</section>`;
}
export async function willInformationDelivery(context){
 try{
  if(context.request.method!=='POST')return json({ok:false,code:'METHOD_NOT_ALLOWED'},405);
  requireSameOrigin(context.request);
  const raw=await context.request.text();if(raw.length>3000)return json({ok:false,code:'REQUEST_TOO_LARGE'},413);
  const body=JSON.parse(raw);if(body.reviewConsent!==true||typeof body.draftId!=='string')return json({ok:false,code:'WILL_REVIEW_CONSENT_REQUIRED'},403);
  const url=new URL('/api/account-financial-will-drafts',context.request.url);url.searchParams.set('id',body.draftId);
  const response=await draftApi({...context,request:new Request(url)});
  if(!response.ok)return response;
  const saved=await response.json();if(saved.draftType!=='WILL')return json({ok:false,code:'WILL_DRAFT_REQUIRED'},400);
  if(saved.version!==body.expectedVersion)return json({ok:false,code:'DRAFT_VERSION_CONFLICT'},409);
  if(body.preparationMode!==undefined&&body.preparationMode!=='SIMPLE_PREPARATION_RECORD')return json({ok:false,code:'WILL_PREPARATION_MODE_INVALID'},422);
  let reference='';
  const views=[];
  for(const locale of ['zh-Hans','en']){
   const report=await prepareEstateInformation({request:new Request(new URL('/api/customer-estate-planning',context.request.url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...saved.payload,locale,consent:true,confirmedForReview:true})})});
   if(!report.ok)return report;views.push((await report.json()).view);
  }
  if(body.preparationMode==='SIMPLE_PREPARATION_RECORD'){
   const sections=saved.payload.sections||{},people=[...(sections.identity?.items||[]),...(sections.family?.items||[])],names=new Map(people.map(p=>[p.personId,p.label?.trim()]));
   if(sections.trusts?.items?.length||people.some(p=>p.minor==='YES')||sections.assets?.items?.some(p=>p.category==='BUSINESS_INTEREST'||['SHARED','JOINT','DISPUTED'].includes(p.ownership))||sections.gifts?.items?.some(p=>p.category!=='RESIDUE_SHARE'||p.instruction))return json({ok:false,code:'WILL_COMPLEX_PREPARATION_REVIEW_REQUIRED'},422);
   const shares=(sections.gifts?.items||[]).filter(p=>p.category==='RESIDUE_SHARE');
   const basisPoints=shares.map(p=>{const text=String(p.percentage);if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(text))return null;const [units,fraction='']=text.split('.');return Number(units)*100+Number(fraction.padEnd(2,'0'));});
   const namedRoles=['executors','beneficiaries'].every(group=>sections[group]?.items?.length&&sections[group].items.every(p=>names.get(p.personId)));
   if(!sections.identity?.items?.length||sections.identity.items.some(p=>!p.label?.trim())||!namedRoles||views.some(v=>v.distribution.requiresReview)||basisPoints.some(n=>!Number.isSafeInteger(n))||basisPoints.reduce((a,b)=>a+b,0)!==10000)return json({ok:false,code:'WILL_SIMPLE_PREPARATION_DETAILS_REQUIRED'},422);
   const owner=sections.identity.items[0];
   const executors=sections.executors.items;
   const recipients=new Set(sections.beneficiaries.items.map(item=>item.personId));
   const uniqueIds=items=>new Set(items.map(item=>item.personId)).size===items.length;
   if(sections.identity.items.length!==1||!uniqueIds(people)||people.some(p=>!p.personId)||
      !uniqueIds(executors)||!executors.some(p=>p.role==='PRIMARY')||
      executors.some(p=>p.personId===owner.personId||!['PRIMARY','SUBSTITUTE'].includes(p.role))||
      recipients.has(owner.personId)||recipients.size!==sections.beneficiaries.items.length||
      new Set(shares.map(item=>item.beneficiaryPersonId)).size!==recipients.size||
      shares.some((p,i)=>!recipients.has(p.beneficiaryPersonId)||basisPoints[i]<=0))
    return json({ok:false,code:'WILL_SIMPLE_PREPARATION_DETAILS_REQUIRED'},422);
   const roster=role=>executors.filter(p=>p.role===role).map(p=>esc(names.get(p.personId))).join(' / ');
   const allocation=shares.map(p=>'<li>'+esc(names.get(p.beneficiaryPersonId))+' · '+esc(p.percentage)+'%</li>').join('');
   const substitute=roster('SUBSTITUTE');
   reference=`<section><h1>Reference Will draft / 参考遗嘱草稿</h1>
    <p>For preparation only. No jurisdiction-specific legal review, signing, witnessing or legal validity is established by this document.</p>
    <p>仅供准备和参考。本文件不代表已获适用司法管辖区的法律审核、有效签署、见证或正式成立。</p>
    <h2>My intentions / 本人意愿</h2>
    <p>I, ${esc(owner.label)}, would like the following arrangements reviewed alongside my recorded assets, responsibilities and personal wishes below.</p>
    <p>我，${esc(owner.label)}，希望结合下列资产、责任及个人意愿，复核以下安排。</p>
    <h2>Proposed executors / 拟任执行人</h2><p>${roster('PRIMARY')}</p>
    ${substitute?'<p>Substitute / 替补人选 · '+substitute+'</p>':''}
    <h2>My proposed division of the remaining estate / 本人拟定的剩余遗产分配</h2>
    <ul>${allocation}</ul><p>Open questions are listed for review. No instructions have been inferred for missing details.</p>
    <p>待核实事项列于下文。未填写的内容保留为空，不代为决定。</p></section>`;
  }
  const html=`<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Estate information draft / 遗嘱资料整理稿</title><style>body{font:16px/1.7 system-ui;max-width:1000px;margin:24px auto;padding:20px;overflow-wrap:anywhere}section{margin:24px 0}h1{font-size:26px}h2{font-size:20px}@media print{section[lang=en]{break-before:page}}</style><main><p>DRAFT INFORMATION · NOT AN EXECUTED WILL / 资料整理稿 · 非已签署生效遗嘱</p><p>${esc(saved.draftId)} · Version / 版本 ${saved.version} · ${esc(saved.digest)}</p><p>Jurisdiction / 司法管辖区: ${esc(saved.payload.jurisdiction)} · Retention expiry / 保留截止: ${esc(saved.expiresAt)}</p>${reference}${section(views[0],'zh-Hans')}${section(views[1],'en')}<p>HTML delivery. PDF file, signature and professional legal review are not supplied by this download. / 此下载交付 HTML 文件，不包含 PDF 文件、签署或专业法律审核。</p></main></html>`;
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Content-Disposition':`attachment; filename="will-information-v${saved.version}.html"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",'X-PHIOS-Draft-Version':String(saved.version),'X-PHIOS-Draft-Digest':saved.digest}});
 }catch(error){return json({ok:false,code:error.code||'WILL_INFORMATION_DELIVERY_INVALID'},error.status||400);}
}
