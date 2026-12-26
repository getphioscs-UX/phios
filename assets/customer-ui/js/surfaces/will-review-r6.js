import {zipStored,xmlEscape} from './dar-package.js';
import {tr,esc,reRenderOnLocale} from './runtime-ui.js';

// Source paragraph ranges (zero based). Names, signatures and legal outcomes never come from the example.
const review=[
 [1,6,'Identity and earlier wills','本人及既有遗嘱','identity documents','Review jurisdiction, existing instruments and scope. No revocation is made.'],
 [7,22,'Executors and trustees','执行人及受托人','executors','Confirm primary and successive appointments, availability, trustee capacity and powers.'],
 [23,27,'Guardians','监护意向','guardians','Identify dependants and backup arrangements. Check eligibility and acceptance.'],
 [28,53,'Specific gifts · Appendix','特定遗赠及附录','gifts','Match gifts to bank accounts, funds, other assets, private shares and vehicles. Check alternate beneficiaries for each.'],
 [54,68,'Policies, digital accounts and nominations','保单、数字账户及提名','assets','Check insurance, third-party policies, platform holdings and provident fund nominations independently. Confirm ownership before including any benefit.'],
 [70,107,'Personal property and business interests','个人财物与企业权益','liabilities guarantees','Review valuables, real property, restrictions on sale, investments, business interests, successors, debts and contingent guarantees.'],
 [108,117,'Residual estate','剩余遗产','beneficiaries','Review debts, costs, shares and alternatives. Confirm the residue after checking the specific gifts.'],
 [118,146,'Trustee powers and digital memorandum','受托权限及数字资产备忘录','digital_assets','Review trustee powers and digital facilitator. Distinguish records to retain and records to review for disposal. Confirm device access authority and dispute handling. Never include credentials.'],
 [147,157,'Conditions requiring review','待复核条件','exclusions','Review survivorship, insolvency, capacity, exclusions and household wishes. No condition or waiting period is assumed.'],
 [158,181,'Trust arrangements','信托安排','trusts','Check duration, dependants, maintenance, use and sale of property, trustee discretion, vesting and alternatives.'],
 [182,197,'Intentions and personal messages','个人意愿及留言','funeral_wishes','Confirm omissions, distribution intentions, personal wishes and messages independently.'],
 [198,261,'Execution review only','签署程序复核','advisors','Testator, interpreter and two witness positions are reserved for professional review. No signature, witnessing or date of execution is recorded.'],
 [262,301,'Declaration form · review only','声明表复核','family','Review separately with the testator, witnesses, estate planner and translator. No declaration is made by this document.']
];
const warning='WILL PREPARATION DRAFT  |  For reference and professional review only  |  No local legal review  |  Not for signature or execution';
const warningZh='遗嘱准备草稿｜仅供参考及专业复核｜未完成当地法律审核｜不可作为正式签署或执行文件';
const declarations=["我了解此文件仅为根据本人所提供或选择的资料生成的遗嘱准备草稿，供本人参考及适当专业人士复核。此文件尚未经过适用司法辖区的法律审核，不构成已经正式订立、可签署或可执行的最终遗嘱，也不自动撤销任何现有遗嘱。本人应在正式使用前取得适当的当地专业法律复核，并完成适用手续。","I understand that this document is a Will Preparation Draft based on information I have provided or chosen, for personal reference and appropriate professional review only. It has not been legally reviewed for the applicable jurisdiction, is not a final, duly executed or executable Will, and does not automatically revoke any existing Will. I should obtain appropriate local legal review and complete the applicable formalities before formal use."];
const missing='Not provided / pending confirmation · 未提供／待确认';
const labels={label:'Name or description',relationship:'Relationship',minor:'Minor dependant',personId:'Person',beneficiaryPersonId:'Beneficiary',role:'Role',category:'Category',estateInclusion:'Inclusion for review',ownership:'Ownership',institution:'Institution',nomination:'Nomination',businessSuccession:'Succession',value:'Value',currency:'Currency',percentage:'Percentage',instruction:'Intention',documentLocation:'Document location'};
function formIsValid(draft){return Object.values(draft.sections).every(s=>s.items.every(x=>!x.value||/^\d+(?:\.\d{1,2})?$/.test(x.value)));}
function pages(draft,sections){
 const people=new Map(['identity','family'].flatMap(k=>draft.sections[k].items.map(r=>[r.personId,r.label.trim()])));
 const rows=k=>draft.sections[k].items;
 const valid=msg=>{throw Error(msg);};
 if(!formIsValid(draft))valid(tr('Check the amounts and required dates before previewing.','请先检查金额和日期。'));
 if(!rows('identity').some(r=>r.label.trim()))valid(tr('Enter your name or a private label under About you.','请在本人资料中填写姓名或私人代称。'));
 const totals=new Map();
 for(const [key] of sections)for(const item of rows(key)){
  if(!item.label.trim())valid(tr('Name or describe each item, or remove the empty row.','请填写每项名称或说明，或移除空白行。'));
  for(const field of ['personId','beneficiaryPersonId'])if(field in item&&!people.get(item[field]))valid(tr('Select a declared person for each linked role or gift.','请为每个角色或赠与选择已登记人士。'));
  if(key==='gifts'&&(['RESIDUE_SHARE','PERCENTAGE_GIFT'].includes(item.category)||item.percentage)){
   const v=item.percentage;
   if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(v)||+v<=0||+v>100)valid(tr('Enter percentages above 0 and up to 100 with two decimals at most.','请填写大于 0 且不超过 100 的百分比，最多两位小数。'));
   const group=item.category==='RESIDUE_SHARE'?'residue':item.category+':'+item.label.trim();
   totals.set(group,(totals.get(group)||0)+Math.round(+v*100));
  }
 }
 if([...totals.values()].some(n=>n!==10000))valid(tr('Each percentage allocation must total 100%. Check the residue and each named gift separately.','各组比例须合计 100%。请分别核对剩余遗产及各同名赠与。'));
 const appendix=([key,en,zh])=>[en+' / '+zh,'Status · '+draft.sections[key].status,...(rows(key).length?rows(key).flatMap((item,i)=>[
  String(i+1)+'. '+item.label,...Object.entries(item).filter(([k])=>k!=='label'&&!(k==='personId'&&['identity','family'].includes(key))).map(([k,v])=>(labels[k]||k)+' · '+((['personId','beneficiaryPersonId'].includes(k)?people.get(v):v)||missing))
 ]):[missing])];
 const matters=[
  ['05–07','Deposits, investment funds and individually identified gifts','assets'],
  ['08–10','Unlisted shares, vehicles and other specified items','assets'],
  ['11–14','Insurance and third-party policies, platform accounts, provident fund nominations','assets'],
  ['15–17','Valuables and other personal belongings','assets'],
  ['18–20','Real property, restrictions, private investments and business succession','assets'],
  ['22–23','Debts, remaining shares, substitute directions and trustee powers','gifts'],
  ['24–25','Digital facilitator and memorandum, retention and disposal instructions','digital_assets'],
  ['24–27 · Declaration','Survival period, insolvency, capacity and household arrangements','beneficiaries'],
  ['28–29','Trust period, maintenance, use of property, termination and alternative shares','trusts'],
  ['30–33','Intentional omissions, exclusions, distribution review and personal message','exclusions']
 ];
 const pages=review.map(([from,to,title,zh,keys,note],i)=>[String(i+1).padStart(2,'0')+'   '+title+' / '+zh,
  'Reference paragraphs '+from+'–'+to+'   ·   Local professional review pending',note,
  ...keys.split(' ').map(k=>sections.find(s=>s[0]===k)).flatMap(appendix)]);
 pages[0].splice(1,0,'Prepared from your entries · '+(draft.dataDate||missing),'Jurisdiction to review · '+(draft.jurisdiction||missing),'Currency · '+(draft.currency||missing),draft.financialImport?'Includes financial entries selected for review. Recheck source and permission.':'Self-reported entries only.');
 pages.push(['Appendix A · Property and distribution cross-check / 资产与分配核对',
  'For each proposed gift, check the asset, evidence of ownership, beneficiary and any alternative. No disposition is assumed.',
  ...rows('gifts').map(g=>g.label+' · '+g.category+' · '+people.get(g.beneficiaryPersonId)+' · '+(g.percentage?g.percentage+'%':missing)+' · '+(g.instruction||missing)),
  ...(rows('gifts').length?[]:[missing]),'Declared asset references / 申报资产索引',
  ...rows('assets').map(a=>a.label+' · '+a.category+' · '+(a.ownership||missing)+' · '+(a.nomination||missing)),...(rows('assets').length?[]:[missing])]);
 pages.push(['Appendix B · Clause review index / 条目复核索引',
  'Numbers follow the reference, including repeated numbers. Each item needs separate confirmation.',
  ...matters.map(([n,title,k])=>n+'   '+title+' — '+(rows(k).length?'See '+sections.find(x=>x[0]===k)[1]+' · pending review':missing))]);
 pages.push(['Appendix C · Review register / 待核事项',...sections.map(([k,en,zh])=>en+' / '+zh+' · '+rows(k).length+' · '+draft.sections[k].status),'Confirm cross-border assets, joint ownership, trust terms, nominations, taxes and earlier wills with a local professional.',...declarations]);
 return pages;
}
function docx(pages){
 const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const p=(text,size=22,color='223D35',page=false)=>'<w:p><w:pPr>'+(page?'<w:pageBreakBefore/>':'')+'<w:spacing w:after="160"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Cambria" w:eastAsia="Microsoft YaHei"/>'+(size!==22?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xmlEscape(String(text).replace(/[\x00-\x08\x0b-\x1f]/g,' '))+'</w:t></w:r></w:p>';
 const body=pages.map(([title,...lines],i)=>p(title,32,'155B48',i>0)+lines.map(line=>p(line)).join('')).join('');
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const link=(type,target)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
 const types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>';
 return zipStored([['[Content_Types].xml',types],['_rels/.rels',link('officeDocument','word/document.xml')],['word/_rels/document.xml.rels',link('header','header1.xml')],['word/header1.xml','<w:hdr xmlns:w="'+w+'">'+p(warning,18,'953C25')+p(warningZh,18,'953C25')+'</w:hdr>'],['word/document.xml','<w:document xmlns:w="'+w+'" xmlns:r="'+rel+'"><w:body>'+body+'<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2230" w:right="1280" w:bottom="1350" w:left="1280" w:header="510" w:footer="600"/></w:sectPr></w:body></w:document>']]);
}
export function installWillReview(form,capture,sections){
 const panel=document.createElement('section');panel.className='r6-will';form.append(panel);
 let version=null;
 const clear=()=>{version=null;panel.querySelector('[data-review]')?.replaceChildren();};
 function render(){
  clear();
  panel.innerHTML='<h3>'+tr('Free Will Preparation','免费遗嘱准备')+'</h3><p>'+tr('Use a private label. Include earlier wills and foreign assets in Documents. For gifts split by percentage, use the same item label. Complex arrangements can still be reviewed.','可用私人代称。在文件位置注明既有遗嘱及跨境资产。同一赠与按比例拆分时请用相同名称。复杂情况仍可下载复核草稿。')+'</p><button type="button" class="cx-button" data-preview-will>'+tr('Preview my draft','预览我的草稿')+'</button><div data-review></div>';
  const box=panel.querySelector('[data-review]');
  panel.querySelector('button').onclick=()=>{
   clear();
   try{
    const d=capture(),plan=pages(d,sections);version=JSON.stringify(d);
    box.removeAttribute('role');
    box.innerHTML='<h4>'+esc(warningZh)+'</h4><p>'+warning+'</p>'+plan.map(([h,...lines])=>'<details><summary>'+esc(h)+'</summary>'+lines.map(l=>'<p>'+esc(l)+'</p>').join('')+'</details>').join('')+
     '<label><input type="checkbox" data-draft-consent autocomplete="off"> '+declarations.join('<br>')+'</label><p role="alert"></p><button type="button" class="cx-button" data-docx>'+tr('Download editable draft (.docx)','下载可编辑草稿 (.docx)')+'</button><p>'+tr('Editing resets confirmation. Save separately in My Will. Nothing is shared with a professional.','编辑后须重新确认。保存至我的遗嘱是独立操作，不向专业人士共享。')+'</p>';
    for(const [id,en,zh] of [['professional-will-writing','Request a quote','专业遗嘱报价'],['family-legacy','Family legacy','家庭传承'],['business-succession','Business succession','企业传承']]){
     const a=document.createElement('a');a.href='/professional/appointments/?service='+id+'&locale='+tr('en','zh-Hans');a.textContent=tr(en,zh);box.append(a);
    }
    box.querySelector('[data-docx]').onclick=()=>{
     const consent=box.querySelector('[data-draft-consent]');
     if(!version||JSON.stringify(capture())!==version||!consent?.checked){box.querySelector('[role=alert]').textContent=tr('Preview the current version and confirm the declaration first.','请先预览本次版本并确认声明。');return;}
     const url=URL.createObjectURL(new Blob([docx(plan)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
     const a=document.createElement('a');a.download='PHI-OS-Will-Preparation-DRAFT.docx';a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
     consent.checked=false;box.querySelector('[role=alert]').textContent=tr('Draft download requested. Keep your copy private.','已请求下载。请妥善保管私人草稿。');
    };
   }catch(e){box.textContent=e.message;box.setAttribute('role','alert');}
  };
 }
 for(const event of ['input','change','click'])form.addEventListener(event,e=>{if(!panel.contains(e.target)&&(event!=='click'||e.target.closest('[data-remove],[data-estate-add]')))clear();});
 for(const event of ['pagehide','phios:account-logout'])window.addEventListener(event,clear);
 reRenderOnLocale(render);render();return clear;
}
