import {commerceCatalogUrl,salesCurrency} from '../sales-currency.js';
import {accountRequest,getSecureDraft,draftError} from './secure-drafts.js';
import {esc,tr,locale} from './runtime-ui.js';
export function installFinanceReportCoverage(){
 const card=document.querySelector('[aria-labelledby="finance-report-preview-title"] .cx-card');if(!card)return;
 const host=document.createElement('div');card.append(host);
 const text=(en,zh)=>`<span data-cx-en="${esc(en)}" data-cx-zh="${esc(zh)}">${esc(tr(en,zh))}</span>`;
 host.innerHTML=`<p>${text('Choose English, Simplified Chinese or bilingual. Four follow-up questions remain included. Reopen and download the same report without regenerating it. Updated information requires a new report purchase.','可选择英文、简体中文或双语，仍包含后续四个问题。同一报告可持续重开与下载；更新资料后重新生成须另购报告。')}</p><label><input type="checkbox" data-coverage-consent> ${text('Use my exact saved version to check coverage or generate a free snapshot.','使用我的精确保存版本检查覆盖情况或生成免费快照。')}</label><div class="cx-cluster"><button type="button" class="cx-button cx-button--secondary" data-coverage-check>${text('See what my saved information can show','查看当前资料能完成哪些章节')}</button><button type="button" class="cx-button" data-free-report>${text('Download free snapshot · 8 printable HTML pages','下载免费快照 · 8 页可打印 HTML')}</button></div><div data-coverage-result role="status"></div>`;
 let purchasedLocale=locale()==='zh-Hans'?'zh-Hans':'en',paidProduct=null,priceEpoch=0;
 const paidOffer=document.createElement('section');paidOffer.dataset.financialPaidLanguageOffer='';paidOffer.className='cx-card cx-stack';host.prepend(paidOffer);
 function renderPaidOffer(){
  const options=paidProduct?.reportPresentationOptions||[],quote=options.find(q=>q.reportLocale===purchasedLocale),price=quote&&Number.isSafeInteger(quote.amountMinor)?new Intl.NumberFormat(locale()==='zh-Hans'?'zh-CN':'en',{style:'currency',currency:quote.currency}).format(quote.amountMinor/100):tr('Price temporarily unavailable','价格暂不可用');
  paidOffer.innerHTML=`<h3>${esc(tr('Financial Full Report','完整财务报告'))}</h3><label>${esc(tr('Purchased report language','购买报告的语言'))}<select data-financial-purchased-locale>${[['en','English','英文'],['zh-Hans','Simplified Chinese','简体中文'],['bilingual','Chinese + English','中文 + English']].map(([value,en,zh])=>`<option value="${value}" ${value===purchasedLocale?'selected':''}>${esc(tr(en,zh))}</option>`).join('')}</select></label><p data-financial-full-report-price>${esc(price)}</p><p>${esc(tr('Four follow-up questions. Currency and website language do not change the report language you select here.','包含四次追问。币种与网站语言不会改变在此选择的报告语言。'))}</p><p>${esc(paidProduct?.checkoutAvailable?tr('Review the confirmed language and price in your account before payment.','付款前请在账户核对报告语言与价格。'):tr('Purchase is not open yet. You can continue using the free financial tools and snapshot.','购买尚未开放，可继续使用免费财务工具与快照。'))}</p><a class="cx-button cx-button--secondary" href="/account/?product=COM-REPORT-FINANCIAL-FULL&amp;reportLocale=${encodeURIComponent(purchasedLocale)}&amp;currency=${salesCurrency()}#commerce">${esc(tr('Review options in Account','到账户查看选项'))}</a>`;
  paidOffer.querySelector('select').onchange=e=>{purchasedLocale=e.target.value;renderPaidOffer();};
 }
 async function loadPaidOffer(){const epoch=++priceEpoch;try{const r=await fetch(commerceCatalogUrl(),{cache:'no-store'}),data=await r.json();if(epoch!==priceEpoch)return;paidProduct=r.ok?data.products?.find(p=>p.productId==='COM-REPORT-FINANCIAL-FULL'):null;}catch{if(epoch!==priceEpoch)return;paidProduct=null;}renderPaidOffer();}
 window.addEventListener('phios:salescurrencychange',loadPaidOffer);window.addEventListener('phios:localechange',renderPaidOffer);renderPaidOffer();loadPaidOffer();
 let downloadUrl=null,requestEpoch=0;
 host.querySelectorAll('[data-coverage-check],[data-free-report]').forEach(control=>control.addEventListener('click',async event=>{
  const button=event.currentTarget,result=host.querySelector('[data-coverage-result]'),draft=getSecureDraft('FINANCIAL');
  if(!draft?.savedRef||draft.dirty){result.textContent=tr('Save and reopen the version you want to review first.','请先保存并重开要检查的资料版本。');return;}
  if(!host.querySelector('[data-coverage-consent]').checked){result.textContent=tr('Confirm use of the saved version first.','请先确认使用保存版本。');return;}
  const epoch=++requestEpoch;button.disabled=true;
  try{const language=locale()==='en'?'en':'zh-Hans',savedDraftRef=draft.savedRef;
   const {grant}=await accountRequest('/api/account-financial-consent',{confirmed:true,savedDraftRef,purpose:'REPORT',language,scopes:['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions'],expiresAt:new Date(Date.now()+86400000).toISOString()});
   if(epoch!==requestEpoch)return;
   if(button.hasAttribute('data-free-report')){
    const job=await accountRequest('/api/account-financial-report',{action:'prepare',publicationVersion:'FINANCE_PUBLICATION_R3',reportTier:'FREE',savedDraftRef,grantId:grant.grantId,language});
    if(epoch!==requestEpoch)return;
    const response=await fetch('/api/account-financial-report',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({action:'open',jobId:job.jobId,savedDraftRef,grantId:grant.grantId,language})});
    if(!response.ok)throw Object.assign(Error('FREE_REPORT_UNAVAILABLE'),{status:response.status});
    const blob=await response.blob();if(epoch!==requestEpoch)return;
    if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=URL.createObjectURL(blob);
    result.innerHTML=`<p>${esc(tr('Free snapshot saved. No model was called. Download and print the HTML file.','免费快照已保存，未调用模型。可下载并打印 HTML 文件。'))}</p><a class="cx-button cx-button--secondary" data-free-download>${esc(tr('Download saved free snapshot','下载已保存的免费快照'))}</a>`;
    const link=result.querySelector('[data-free-download]');link.href=downloadUrl;link.download=`financial-free-v${savedDraftRef.version}-${language}.html`;link.click();return;
   }
   const p=await accountRequest('/api/account-financial-report',{action:'preview',savedDraftRef,grantId:grant.grantId,language});
   if(epoch!==requestEpoch)return;
   result.innerHTML=`<p>${esc(tr('Saved version','保存版本'))} ${esc(p.savedDraftRef.version)} · ${esc(tr('Choose your report language above; four follow-up questions','在上方选择报告语言；后续四个问题'))}</p><ol>${p.chapters.map(c=>`<li><strong>${esc(c.title)}</strong> · ${esc(c.status==='COMMON_CONTENT'?tr('Reading guide','阅读说明'):c.status==='SAVED_FACTS_AVAILABLE'?tr('Saved facts available','已有保存资料'):tr('Details needed','需要补充明细'))}${c.missingMetrics.length?`<p>${esc(tr('Missing: ','待补：'))}${esc(c.missingMetrics.join('、'))}</p>`:''}</li>`).join('')}</ol>`;
  }catch(error){result.textContent=draftError(error);}finally{button.disabled=false;}
 }));
 const clear=()=>{requestEpoch++;if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=null;host.querySelector('[data-coverage-result]').replaceChildren();host.querySelector('[data-coverage-consent]').checked=false;};window.addEventListener('phios:account-logout',clear);window.addEventListener('pagehide',clear);
}
