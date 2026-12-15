import {renderSavedTarotSpread} from '../../assets/customer-ui/js/surfaces/symbolic-report-preview-r1.js';
import {renderSavedIChingFigures} from '../../assets/customer-ui/js/surfaces/iching-consult-renderer.js';
import {authorMarkdownToHtml} from '../ecr-full-report/ecr-author-led-publication-r31.js';
import {validateSymbolicReportDraft} from '../interpretation-runtime/symbolic-formal-report-r1.js';
import art from '../../content/public-ux/symbolic-method/registries/tarot-r2-asset-delivery-registry-v1.json';
import spreads from '../../content/professional/core-method-runtime/tarot-spread-registry-v2.json';
import canonical from '../../content/interpretation/iching/corpus/iching-public-domain-canonical-corpus-v2.json';
import knowledge from '../../content/interpretation/symbolic/c5-owner-commercial-coordinate-addendum-v1.json';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=(locale,en,zh)=>locale==='zh-Hans'?zh:en;
const labels={situation:['Situation','处境'],people:['People','人物'],events:['Events','事件'],choices:['Choices','选择'],constraints:['Constraints/resources','限制与资源'],concern:['Concern','关切'],deadline:['Time frame','时间条件']};
function contextHtml(review,displayFacts){
 const locale=review.context.locale,facts=review.context.userFacts;
 if(displayFacts.some(f=>!facts.some(s=>s.id===f.id&&s.text===f.original)))throw Error('SYMBOLIC_CONTEXT_DISPLAY_SOURCE_MISMATCH');
 return '<dl>'+facts.map(f=>{const display=displayFacts.find(x=>x.id===f.id);return `<dt>${esc((labels[f.id]||[f.id,f.id])[locale==='zh-Hans'?1:0])}</dt><dd>${esc(display?.text||f.text)}${display&&display.text!==f.text?`<details><summary>${copy(locale,'Original input','原始输入')}</summary><p lang="en">${esc(f.text)}</p><small>${copy(locale,'Editorial translation; no facts added.','编辑译文，未增加事实。')}</small></details>`:''}</dd>`;}).join('')+'</dl><p>'+copy(locale,'Not supplied: ','未提供：')+Object.entries(labels).filter(([id])=>!facts.some(f=>f.id===id)).map(([,pair])=>pair[locale==='zh-Hans'?1:0]).join('、')+'</p>';
}
function sourceHtml(review){
 const locale=review.context.locale;
 if(review.snapshot.method==='TAROT')return '<ol>'+review.snapshot.confirmedProjection.cards.map(card=>{
  const e=knowledge.entries.find(x=>x.coordinate===card.cardId),base=e?.locator,loc=base?.sourceLocators?.[0],l=base?{...base,edition:base.edition||'1910',part:base.part||'Part II',printedPage:base.printedPage??loc?.printedPage,scanPageIndex:base.scanPageIndex??loc?.scanPageIndex}:null;
  if(!l||l.sourceId!=='TAR-SRC-WAITE-PKT-1910')throw Error('SYMBOLIC_READING_SOURCE_NOT_ADMITTED');
  return `<li><cite>A. E. Waite, The Pictorial Key to the Tarot</cite> · ${esc(l.edition)}, ${esc(l.part)} · ${copy(locale,'printed page','印刷页')} ${l.printedPage}. <a href="https://en.wikisource.org/wiki/Page:The_Pictorial_Key_to_the_Tarot.pdf/${l.scanPageIndex}" rel="noopener noreferrer">${copy(locale,'Open the page witness','查看数字见证')}</a><p>${esc(e.localeProjections[locale].symbolicMeaning)}</p></li>`;
 }).join('')+'</ol>';
 const p=review.snapshot.confirmedProjection,selected=[p.primary.hexagramId,...p.changingLines.map(n=>p.primary.hexagramId+':L'+n),...(p.changingLines.length?[p.relating.hexagramId]:[])];
 return '<ol>'+selected.map(coordinate=>{
  const [hex,line]=coordinate.split(':L');
  const entry=canonical.entries.find(e=>e.hexagramId===hex&&(e.linePosition??null)===(line?Number(line):null));
  const modern=knowledge.entries.find(e=>e.coordinate===coordinate);
  if(!entry||!modern)throw Error('SYMBOLIC_READING_SOURCE_NOT_ADMITTED');
  const n=hex.replace('HEXAGRAM-',''),heading=copy(locale,`Hexagram ${n}${line?', line '+line:''}`,`第${n}卦${line?' · 第'+line+'爻':''}`);
  const v=modern.versionedSource,q=v?.replaceModelQuotation?v.preferredText:entry.claim;
  const edition=v?.replaceModelQuotation?v.parallelWitness:null;
  const paraphrases={
   'HEXAGRAM-26':'Great Accumulation: constancy is beneficial; not eating at home is favourable; crossing the great river is beneficial.',
   'HEXAGRAM-26:L4':'The young ox’s horn-bar: fundamentally favourable.',
   'HEXAGRAM-14':'Great Possession: fundamental success.',
   'HEXAGRAM-48:L6':'The well is completed; do not cover it. With trust, fundamental good fortune.',
   'HEXAGRAM-58:L3':'Coming to seek pleasure: unfavourable.'
  };
  const historical=modern.versionedSource?.parallelWitness || modern.locator.qualifiedEdition;
  const traditional=historical
   ? `<cite>${esc(historical.edition)}</cite> · ${copy(locale,'volume','卷')} ${esc(historical.volume)}`
   : ['14','26'].includes(n) ? `<cite>${copy(locale,'Zhouyi Jijie, Siku Quanshu edition','《周易集解》四库全书本')}</cite> · ${copy(locale,'volume','卷')} ${n==='14'?'四':'六'} · ${copy(locale,'the matching judgment/image or line-four note','对应卦辞、《彖》《象》或六四注')}` : copy(locale,'PHI OS source-bound editorial explanation; no separately identified traditional quotation is supplied here.','PHI OS据来源所作原创释义；此处未另列具名注家原文。');
  return `<li><h3>${esc(heading)}</h3><h4>${copy(locale,'Ancient Chinese text','古籍原文')}</h4><blockquote lang="zh-Hans">${esc(q)}</blockquote><p>${edition?`<cite>${esc(edition.edition)}</cite> · ${copy(locale,'volume','卷')} ${esc(edition.volume)} · <a href="${esc(edition.sourceUrl)}">${copy(locale,'Read this edition','查看此版本')}</a>`:`Project Gutenberg 25501 · ${copy(locale,'text line','文本行')} ${entry.provenance.digitalWitnessLine} · <a href="https://www.gutenberg.org/ebooks/25501">${copy(locale,'Witness and version','见证与版本')}</a>`}</p>${locale==='en'&&paraphrases[coordinate]?`<h4>English paraphrase</h4><p>${esc(paraphrases[coordinate])}</p><small>PHI OS literal paraphrase of the quoted text, not a historical English translation or a prediction.</small>`:''}<h4>${copy(locale,'Traditional interpretation','传统解释')}</h4><p>${traditional}</p><p>${esc(modern.localeProjections[locale].symbolicMeaning.replace(/Legge.*$/,'').trim())}</p><h4>${copy(locale,'PHI OS modern application','PHI OS现代应用')}</h4><p>${esc(modern.localeProjections[locale].realityApplication)}</p><small>${copy(locale,'A conditional editorial application, distinct from the ancient quotation and not evidence of an event in your life.','条件性的原创应用，与古文原句分开，不作为现实事件的证据。')}</small></li>`;
 }).join('')+'</ol>';
}
export function renderSymbolicOnlineCustomerReading({review,draft,reportId,displayFacts=[],synthetic=false,ownerReview=false}={}){
 validateSymbolicReportDraft(review,draft);
 const method=review.snapshot.method,locale=review.context.locale,t=(en,zh)=>copy(locale,en,zh);
 const followup=`<p>${t('The purchased reading includes four questions about this same reading. Reopening a saved answer does not redraw, recast or regenerate the report.','已购私人阅读包含围绕同一份阅读的四次追问。重新打开已保存回答不会重新抽牌、起卦或生成报告。')}</p><p>${t('Once delivered, open this reading in Account and choose “Report questions”. The service checks the same order, access and source on each request.','交付后，在 Account 打开这份阅读，选择“报告追问”。每次请求仍核对同订单、当前权益与来源。')}</p><a class="cx-button" href="/account/#report-questions-${encodeURIComponent(reportId)}">${t('Open Account questions','进入账户追问')}</a>${synthetic&&ownerReview?`<p>${t('This is an unpublished editorial fixture; this page grants no paid access or question allowance.','本页为尚未发行的编辑示例，本页本身不授予已购权益或追问额度。')}</p>`:''}`;
 const sections=review.sections.map(s=>{
  const model=draft.sections.find(x=>x.id===s.id);let body;
  if(model)body=authorMarkdownToHtml(model.body).replace(/<p><strong>([^<]+)<\/strong><\/p>/g,'<h3>$1</h3>');
  else if(['T01','I01'].includes(s.id))body=`<h3>${t('Confirmed question','确认题')}</h3><blockquote>${esc(review.context.confirmedQuestion)}</blockquote><details open><summary>${t('Original input, retained verbatim','原始输入，按原文保留')}</summary><p lang="${/[\u4e00-\u9fff]/.test(review.context.originalQuestion)?'zh-Hans':'en'}">${esc(review.context.originalQuestion)}</p></details>`;
  else if(['T02','I02'].includes(s.id))body=contextHtml(review,displayFacts);
  else if(s.id==='T04')body=renderSavedTarotSpread(review.snapshot.confirmedProjection,art,locale,spreads);
  else if(s.id==='I04')body=renderSavedIChingFigures(review.snapshot.confirmedProjection,locale);
  else if(s.id==='T11')body=sourceHtml(review)+followup;
  else if(s.id==='I13')body=sourceHtml(review);
  else if(s.id==='I14')body=followup;
  else throw Error('SYMBOLIC_READING_SECTION_OWNER_REQUIRED');
  return `<section id="${s.id}" class="sp-reading-card" data-reading-section="${s.id}"><h2>${s.id.slice(1)} · ${esc(s.title)}</h2>${body}</section>`;
 }).join('');
 return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${t(method==='TAROT'?'Your Tarot reading':'Your I Ching reading',method==='TAROT'?'你的塔罗阅读':'你的易经阅读')} · PHI OS</title>${['tokens','base','typography','layout','components'].map(x=>`<link rel="stylesheet" href="/assets/customer-ui/${x}.css">`).join('')}${['symbolic-perspectives','tarot','iching-consult'].map(x=>`<link rel="stylesheet" href="/assets/customer-ui/surfaces/${x}.css">`).join('')}<style>body{background:var(--cx-paper,#f5f1e8);color:#234643}.private-reading{max-width:900px;margin:0 auto;padding:24px}.private-reading p,.private-reading dd,.private-reading li{overflow-wrap:anywhere}.private-reading h2{margin-top:2rem}.private-reading nav{position:sticky;top:0;z-index:2;background:var(--cx-paper,#f5f1e8);padding:12px 0;display:flex;gap:14px;overflow-x:auto;white-space:nowrap;border-bottom:1px solid #d7d9ce}.private-reading section{scroll-margin-top:64px}.private-reading header{padding-bottom:16px}.private-reading .reading-question{font-size:1.2rem;max-width:42em}.private-reading h4{margin-top:18px}.private-reading a:focus-visible{outline:3px solid #986e3d;outline-offset:3px}.private-reading .sp-card-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}.private-reading .sp-card__art img{display:block;width:100%;height:320px;object-fit:contain}.private-reading .icx-hexagram-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}.private-reading svg{display:block;width:100%;max-width:360px}.private-reading dd{margin:0 0 12px}.private-reading blockquote{margin:16px 0;padding:16px;border-left:3px solid #b58d58}.private-reading section{padding:20px 0;border-bottom:1px solid #d7d9ce}.private-reading code{white-space:normal;font-size:.8em}.private-reading h3{font-size:1.15rem}.private-reading .sp-card{min-width:0}@media(max-width:600px){.private-reading{padding:16px}.private-reading .sp-card-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.private-reading .sp-card__art img{height:150px}.private-reading .sp-card{padding:6px;font-size:.8rem}.private-reading .sp-card h3{font-size:.9rem}.private-reading .icx-hexagram-pair{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.private-reading .icx-hexagram-pair h3{font-size:1rem}}</style></head><body><main class="private-reading"${synthetic?' data-publication-scope="STRUCTURAL_QA_NOT_CUSTOMER_RELEASE"':''}><header><a href="/account/">${t('Account','账户')}</a><p class="cx-eyebrow">P H I O S · ${method==='TAROT'?'RM19':'RM39'}</p><h1>${t(method==='TAROT'?'Your Tarot reading':'Your I Ching reading',method==='TAROT'?'你的塔罗阅读':'你的易经阅读')}</h1><p class="reading-question">${esc(review.context.confirmedQuestion)}</p><a class="cx-button" href="#${method==='TAROT'?'T04':'I04'}">${t(method==='TAROT'?'View your spread':'Compare the figures',method==='TAROT'?'查看完整牌阵':'查看卦象变化')}</a><p>${t('Private online reading · single language · four report questions','私人在线阅读 · 单语言 · 四次报告追问')}</p>${synthetic&&ownerReview?`<p role="note">${t('Synthetic example · partial editorial acceptance · overall revision required','合成示例 · 部分编辑接受 · 整体仍待修订')}</p>`:''}</header><nav aria-label="${t('Reading contents','阅读目录')}">${review.sections.map(s=>`<a href="#${s.id}">${esc(s.title)}</a>`).join(' · ')}</nav>${sections}</main></body></html>`;
}
