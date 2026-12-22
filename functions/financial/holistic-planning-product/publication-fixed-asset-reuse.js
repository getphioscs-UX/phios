import {sha256Hex} from '../../document-assembly/digest.js';
import {Buffer} from 'node:buffer';
import {compileR32,R32_VERSION} from '../calculation-runtime/publication-paths-r3-2.js';

// The pinned contract includes the independent Owner decision, V1 provenance,
// V2 bytes and R2 map identity. The measured file retains its pre-approval text.
const contractDigest='42d9c21fcbae10b24a0d9eca45899028ddad2b8cc1f807e28b997f81a54699d3';
export const FIXED_ASSET_POLICY=Object.freeze({mode:'EXACT_R2_IMAGE_WITH_ALLOWED_OVERLAYS',p03:'FROZEN_APPROVED',nativeR4:'HISTORICAL_ONLY',p21:'FINANCIAL_OVERLAY_SCHEMA_P21_V2'});
export function assertApprovedMethodAsset(contract,assets){
 const approval=contract?.assetAdmission?.methodEmptySlot;
 if(!approval||!assets||sha256Hex(contract)!==contractDigest)throw Error('P21_APPROVED_EMPTY_SLOT_SOURCE_REQUIRED');
 const path=contract.pages[20].asset,uri=assets[path],bytes=assets[approval.mappingPath];
 if(typeof uri!=='string'||!uri.startsWith('data:image/webp;base64,'))throw Error('P21_ARTWORK_REQUIRED');
 const art=Buffer.from(uri.slice(23),'base64');
 if(art.length!==contract.assets[5].bytes||sha256Hex(art)!==approval.assetSha256||
    uri!=='data:image/webp;base64,'+art.toString('base64'))throw Error('P21_ARTWORK_DIGEST');
 if(!(bytes instanceof Uint8Array)||sha256Hex(bytes)!==approval.mappingSha256)throw Error('P21_MAPPING_DIGEST');
 const map=JSON.parse(new TextDecoder().decode(bytes));
 if(map.asset.sha256!==approval.assetSha256||map.slots.length!==8||
    art.readUIntLE(24,3)+1!==map.asset.width||art.readUIntLE(27,3)+1!==map.asset.height)
  throw Error('P21_PAIR_INVALID');
 // The digest pins the exact measured rectangles, including their order and text constraints.
 return map;
}

export function verifyMergedSource(p,envelope,authority){
 if(p.displayName!=='TEST_ONLY'||p.source.ownerRef!=='synthetic-owner'||p.source.subjectRef!==p.source.ownerRef)
  throw Error('P21_SOURCE_APPROVAL_BLOCKED_SYNTHETIC_REVIEW_ONLY');
 const {source,asOfDate,currency,contentDigest,...rest}=p;
 const {context,input}=envelope.sourceSnapshot;
 if(source.contentDigest!==envelope.baseSourceDigest||p.calculationDigest!==envelope.baseCalculationDigest||
    source.sourceRef!==context.sourceDraftRef||source.contentDigest!==context.sourceDigest||context.asOfDate!==asOfDate||
    contentDigest!==sha256Hex({...rest,source,asOfDate,currency}))throw Error('MERGED_SAME_SAVED_SOURCE_REQUIRED');
 if(!Number.isSafeInteger(source.version)||source.version<1||String(source.version).length>10||!/^\d{4}-\d{2}-\d{2}$/.test(asOfDate)||
    !Number.isFinite(Date.parse(asOfDate))||new Date(asOfDate).toISOString().slice(0,10)!==asOfDate||
    !/^[A-Z]{3}$/.test(currency)||currency!==input.currency)throw Error('P21_REPORT_IDENTITY');
 const subjects=context.admittedSubjects;
 if(context.currentConsent!==true||context.localPreview!==true||!Array.isArray(subjects)||
    !subjects.includes('SELF')||new Set(subjects).size!==subjects.length||
    !Array.isArray(input.subjects)||new Set(input.subjects).size!==input.subjects.length||
    input.subjects.some(id=>!subjects.includes(id))||!Number.isSafeInteger(p.allowedSubjectCount)||p.allowedSubjectCount<1)
  throw Error('P21_SUBJECT_AUTHORITY');
 if(!['en','zh-Hans'].includes(p.language)||envelope.version!==R32_VERSION||envelope.status!=='LOCAL_SYNTHETIC_HUMAN_REVIEW_ONLY'||
    envelope.commercial?.artifactLanguage!=='BILINGUAL'||envelope.commercial.providerCalls!==0||
    p.tier!=='PAID'||p.publicationVersion!=='FINANCE_PUBLICATION_R3_1_CANDIDATE')throw Error('P21_REVIEW_ONLY');
 const result=compileR32(context,input,p.policyEvents);
 if(envelope.scenarioDigest!==sha256Hex(JSON.stringify(input))||
    envelope.contentDigest!==sha256Hex(JSON.stringify({base:contentDigest,input,result}))||
    sha256Hex(envelope.result)!==sha256Hex(result))throw Error('P21_SCENARIO_DIGEST');
 // The QA issuer resolves the current grant and issued row on every render.
 const row=authority?.read?.(contentDigest,envelope.contentDigest);
 if(!row||row.owner_ref!==source.ownerRef||row.environment!=='QA'||row.state!=='REPORT_ISSUED'||
    row.nature!=='DRAFT'||row.product_id!=='COM-REPORT-FINANCIAL-FULL'||row.reversed!==0||
    row.source_digest!==source.contentDigest||String(row.saved_version)!==String(source.version)||
    row.report_id!==contentDigest||row.report_artifact_id!==sha256Hex(envelope)||row.expiresAt<=Date.now()||
    !Number.isSafeInteger(row.expiresAt)||row.revoked!==false)throw Error('P21_CURRENT_REVIEW_GRANT_REQUIRED');
 return {generatedAt:row.issued_at,publicReportNumber:row.public_report_number,synthetic:true};
}

const reviewLabels=new Map([
 ['confirm-reserves',['核对储备','Check reserves']],['review-goals',['复核目标','Review goals']],
 ['check-protection',['核对保障','Check cover']],['set-review',['安排复核','Plan review']],
 ['reconcile-shortfall',['核对缺口','Check shortfall']],['review-commitments',['复核承诺','Check obligations']],
 ['complete-records',['补齐记录','Complete records']],['confirm-basis',['核对依据','Check basis']]
]);
export function methodOverlay(map,p,envelope,manifest){
 const positions=manifest.flatMap((id,i)=>id==='P21'?[i+1]:[]);
 if(positions.length!==1)throw Error('P21_FOLIO_REQUIRED');
 const priorities=[...new Set(p.priorities)].slice(0,3);
 const scenario=envelope.result.models.slice(0,4).some(m=>m.eligible);
 const values=[[p.asOfDate],['V'+p.source.version],[p.currency],
  scenario?['声明情景','Declared']:['未提供','Not provided']];
 for(let i=0;i<3;i++){
  const label=i<priorities.length?reviewLabels.get(priorities[i]):[];
  if(!label)throw Error('P21_UNKNOWN_PRIORITY');
  values.push(label);
 }
 values.push([String(positions[0])]);
 return map.slots.map(({id,rectPercent:r,text:t},i)=>{
  const style='left:'+r.x+'%;top:'+r.y+'%;width:'+r.width+'%;height:'+r.height+'%;color:'+t.color+
   ';font-size:'+100*t.fontSizePxAtSource/map.asset.width+'cqw;line-height:'+t.lineHeight+
   ';padding:'+100*t.paddingPxAtSource/map.asset.width+'cqw;text-align:'+t.align;
  return '<div class="method-slot" data-slot="'+esc(id)+'" style="'+style+'">'+
   values[i].map(line=>'<span>'+esc(line)+'</span>').join('')+'</div>';
 }).join('');
}
export const methodCss='@font-face{font-family:PHIOSReport;src:url("/assets/fonts/private-report/NotoSansSC-Regular.ttf") format("truetype");font-display:block}.method-sheet{container-type:inline-size}.method-sheet .art{object-fit:contain}.method-slot{position:absolute;display:flex;flex-direction:column;justify-content:center;background:transparent;font-family:PHIOSReport,"Microsoft YaHei",sans-serif;white-space:nowrap}.method-slot span{flex:none}.method-sheet .review-watermark{bottom:4%;background:transparent}';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fitFinancialOverlay(root){
 for(const box of root.querySelectorAll('.method-slot')){
  const b=box.getBoundingClientRect(),css=getComputedStyle(box);
  for(const line of box.children){
   const range=document.createRange();range.selectNodeContents(line);
   const rect=range.getBoundingClientRect();
   if(rect.left<b.left-.5||rect.right>b.right+.5||rect.width>b.width-2*parseFloat(css.paddingLeft)+.5||rect.top<b.top-.5||rect.bottom>b.bottom+.5)
    throw Error('P21_SLOT_OVERFLOW');
  }
 }
 const overflow=e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1;
 for(const n of root.querySelectorAll('.cover-name')){let fits=false;for(let size=16;size>=12;size-=.5){n.style.fontSize=size+'px';if(!overflow(n)&&!overflow(n.parentElement)){fits=true;break;}}if(!fits)throw Error('FINANCIAL_COVER_SAFE_ZONE_EXCEEDED');}
 for(const n of root.querySelectorAll('.cover-secondary,.catalog-status,.status-zh,.status-en,.appendix-display-en'))if(overflow(n))throw Error('FINANCIAL_OVERLAY_TEXT_OVERFLOW');
 return true;
}
export const financialOverlayFitScript='('+fitFinancialOverlay.toString()+')(document);';
export const APPENDIX_ENGLISH_DISPLAY_ALIASES=Object.freeze({A01:'Loan & Repayment',A02:'Rental Cash Flow',A04:'Bank & Maturity',A07:'Income & Spending',A11:'Estate Preparation',A12:'Goals & Scenarios'});
export function appendixPageNumberOverlay({page,totalPages}){
 if(!Number.isSafeInteger(page)||!Number.isSafeInteger(totalPages)||page<1||page>totalPages)throw Error('P22_PAGE_NUMBER_INVALID');
 return '<span class="appendix-page-number" data-page-number="'+page+'" style="position:absolute;right:3%;top:1.4%;width:8%;height:2.6%;background:#faf7eb;text-align:right;color:#a88742;font:18px/1.4 Georgia">P'+String(page).padStart(2,'0')+'</span>';
}
export function appendixEnglishDisplayOverlay(){
 const top=[658,743,829,915,1003,1091];
 return Object.entries(APPENDIX_ENGLISH_DISPLAY_ALIASES).map(([id,title])=>{const i=Number(id.slice(1))-1,row=i%6,col=i>=6?1:0;return '<span class="appendix-display-en" data-category-alias="'+id+'" style="position:absolute;left:'+(col?64.8:17.8)+'%;top:'+(top[row]/1492*100)+'%;width:15.2%;height:'+(36/1492*100)+'%;background:#faf7ed;display:flex;align-items:flex-start;white-space:nowrap;font:10px/1.45 PHIOSReport,serif;color:#173e50;overflow:hidden">'+title+'</span>';}).join('');
}
export const FINANCIAL_OVERLAY_SCHEMA=Object.freeze({version:'FIN-OVERLAY-R1',p01:{width:1055,height:1491,left:23,top:82.05,widthPercent:54,heightPercent:4.1},p22:{width:1054,height:1492,statusLeft:[36.9,84],statusTop:42.45,rowStep:5.65,statusWidth:11.2,statusHeight:3.5,tickLeft:[33.25,80.3],tickTop:43.4}});
export const financialOverlayCss=`@font-face{font-family:PHIOSReport;src:url('/assets/fonts/private-report/NotoSansSC-Regular.ttf')} .cover-fields{position:absolute;left:23%;top:82.05%;width:54%;height:4.1%;color:#173e50;text-align:center;font-family:PHIOSReport,'Microsoft YaHei',sans-serif;display:flex;flex-direction:column;justify-content:center;gap:1px;overflow:hidden}.cover-name{font-size:16px;line-height:1.3;font-weight:600;overflow-wrap:anywhere;white-space:pre-line}.cover-secondary{font-size:10.5px;line-height:1.3;white-space:nowrap;color:#173e50;font-weight:500}.catalog-status{position:absolute;width:11.2%;height:3.5%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px;overflow:hidden;text-align:center;background:transparent;border:0;border-radius:0;font-family:PHIOSReport,'Microsoft YaHei',sans-serif;line-height:1.25;color:#264c54}.catalog-status .status-zh,.catalog-status .status-en{display:block;flex:none;white-space:nowrap;font-size:10px;line-height:1.25;font-weight:400;margin:0}.catalog-tick{position:absolute;width:2.3%;height:1.8%;font:18px/1 sans-serif;text-align:center;color:#175e62}`;
export function coverFields({name,generatedAt,publicReportNumber,synthetic=false,issued=false,dateStyle='ISO'}){
 if([name,generatedAt,publicReportNumber].some(v=>typeof v!=='string'||!v.trim()))throw Error('COVER_REQUIRED_ISSUANCE_FIELDS');
 if(!/^\d{4}-\d{2}-\d{2}T/.test(generatedAt)||!Number.isFinite(Date.parse(generatedAt)))throw Error('COVER_GENERATED_DATE_REQUIRED');
 if(!synthetic&&!issued)throw Error('COVER_FORMAL_ISSUANCE_REQUIRED');
 if(!/^PHI-(?:QA-)?FIN-\d{4}-\d{6,12}$/.test(publicReportNumber)||synthetic!==publicReportNumber.startsWith('PHI-QA-'))throw Error('COVER_PUBLIC_REFERENCE_REQUIRED_NOT_TECHNICAL_HASH');
 if(!['ISO','LONG'].includes(dateStyle))throw Error('COVER_DATE_STYLE_INVALID');
 const date=dateStyle==='LONG'?new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(generatedAt)):generatedAt.slice(0,10);
 return '<div class="cover-fields" data-cover-schema="FIN-OVERLAY-R1"><div class="cover-name">'+esc(name)+'</div><div class="cover-secondary">生成 / Generated '+esc(date)+' · '+(synthetic?'测试 / Test ref. ':'编号 / Report No. ')+esc(publicReportNumber)+'</div></div>';
}
const statusCopy={INCLUDED:['已收录','Included'],MORE_INFO_NEEDED:['资料待补','Data needed'],DATA_NEEDED:['资料待补','Data needed'],NOT_SELECTED:['本次未收录','Not included'],NOT_INCLUDED:['本次未收录','Not included'],NOT_APPLICABLE:['不适用','Not applicable']};
export function appendixStatusOverlay(catalog,{totalPages}={}){
 if(catalog.length!==12||catalog.some((r,i)=>r.id!=='A'+String(i+1).padStart(2,'0')))throw Error('P22_EXACT_12_ORDER_REQUIRED');
 const s=FINANCIAL_OVERLAY_SCHEMA.p22;
 return catalog.map((r,i)=>{const copy=statusCopy[r.status];if(!copy)throw Error('P22_STATUS_UNKNOWN');const included=r.status==='INCLUDED';if(r.included!==included)throw Error('P22_MANIFEST_STATE_MISMATCH');if(included&&(!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<23||r.end<r.start||r.end>totalPages))throw Error('P22_MANIFEST_RANGE_INVALID');const range=included?String(r.start)+(r.end!==r.start?'–'+r.end:''):'';const col=i>=6?1:0,row=i%6;
 return (included?'<span class="catalog-tick" aria-label="Included" style="left:'+s.tickLeft[col]+'%;top:'+(s.tickTop+row*s.rowStep)+'%">✓</span>':'')+'<div class="catalog-status" data-category="'+r.id+'" data-status="'+r.status+'" style="left:'+s.statusLeft[col]+'%;top:'+(s.statusTop+row*s.rowStep)+'%"><span class="status-zh">'+copy[0]+'</span><span class="status-en">'+(included?'<a href="#page-'+r.start+'" style="color:inherit;text-decoration:none">'+copy[1]+' · '+range+'</a>':copy[1])+'</span></div>';
 }).join('');
}
