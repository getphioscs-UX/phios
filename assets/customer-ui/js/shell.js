import {installSalesCurrencyControls} from './sales-currency.js';
const customerStyle=document.createElement('link');customerStyle.rel='stylesheet';customerStyle.href='/assets/customer-ui/customer-experience.css';document.head.append(customerStyle);
const r5NavigationStyle=document.createElement('link');r5NavigationStyle.rel='stylesheet';r5NavigationStyle.href='/assets/css/navigation-r5.css';document.head.append(r5NavigationStyle);
import {knowledgeNavigationIntent} from './navigation-intent.js';
import {installEntryInputReceiver} from '../../js/entry-context-handoff.js';
installEntryInputReceiver();
import {renderEntryResult} from '../../js/ask-entry-ui.js';
import '../../js/client-visual-consumption.js';
import { CX_NAVIGATION, installNavigationToggle } from './navigation.js';
import { installLocaleControls } from './locale.js';
import { hydrateCustomerAssets } from './assets.js';
import { hydrateSevenVolumeAssets } from './seven-volume-assets.js';
import { installCustomerDialogs } from './dialog.js';
import { installExpandableFigures } from './figure-viewer.js';
import { installStaticAtmosphere } from './static-atmosphere.js';
import { ensureCanonicalPhiosFavicon, ensurePhiosWebManifest } from '../../js/branding/favicon-authority.js';

const ACCOUNT_PRESENTATION = Object.freeze({
  GUEST: Object.freeze({ en: 'Guest', zh: '访客' }),
  AUTHENTICATED: Object.freeze({ en: 'Authenticated', zh: '已登录' }),
  PROFESSIONAL: Object.freeze({ en: 'Professional', zh: '专业账户' })
});

const t = (en, zh) => `data-cx-en="${en}" data-cx-zh="${zh}"`;
const aria = (en, zh) => `data-cx-en-aria-label="${en}" data-cx-zh-aria-label="${zh}" aria-label="${en}"`;

export function presentedAccountState(scope = document) {
  const declared = scope?.body?.dataset?.cxAccountState || globalThis.__PHIOS_CUSTOMER_SHELL_CONTEXT__?.accountState || 'GUEST';
  return Object.hasOwn(ACCOUNT_PRESENTATION, declared) ? declared : 'GUEST';
}

const SUBJECT_LINKS = [{"id":"personal","en":"Personal","zh":"个人","href":"/subjects/personal/"},{"id":"family","en":"Family","zh":"家庭","href":"/subjects/family/"},{"id":"team","en":"Team","zh":"团队","href":"/subjects/team/"},{"id":"business","en":"Business","zh":"企业","href":"/subjects/business/"},{"id":"institution","en":"Institution","zh":"机构","href":"/subjects/institution/"},{"id":"country","en":"Country","zh":"国家","href":"/subjects/country/"}];
function navLinks(active, extraClass = '') {
  return CX_NAVIGATION.primary.map(item => {
    if(item.id==='SUBJECTS') return `<details class="cx-personal-menu cx-subject-menu"><summary ${t(item.en,item.zh)}>${item.en}</summary><div>${SUBJECT_LINKS.map(subject=>`<a class="cx-nav-link ${extraClass}" href="${subject.href}" data-cx-nav-link ${location.pathname===subject.href?'aria-current="page"':''} ${t(subject.en,subject.zh)}>${subject.en}</a>`).join('')}</div></details>`;
    return `<a class="cx-nav-link ${extraClass}" href="${item.href}" data-cx-nav-link ${(item.id===active || (item.id!=='SUBJECTS' && location.pathname.startsWith(item.href)))?'aria-current="page"':''} ${t(item.en,item.zh)}>${item.en}</a>`;
  }).join('');
}

function accountStateBadge(state) {
  const label = ACCOUNT_PRESENTATION[state] || ACCOUNT_PRESENTATION.GUEST;
  return `<span class="cx-account-state" data-cx-account-state="${state}" ${t(label.en, label.zh)}>${label.en}</span>`;
}

function utilityControl(item, state, mobile = false) {
  const cls = mobile ? 'cx-drawer-link' : 'cx-utility-link';
  if (item.id === 'ACCOUNT') {
    return `<a class="${cls} cx-account-link" href="${item.href}" data-cx-nav-link><span ${t(item.en, item.zh)}>${item.en}</span></a>`;
  }
  return `<button class="${cls}" type="button" data-cx-dialog-open="${item.dialogId}" ${aria(item.en, item.zh)}><span ${t(item.en, item.zh)}>${item.en}</span></button>`;
}

function utilityControls(state, mobile = false) {
  return CX_NAVIGATION.utilities.map(item => utilityControl(item, state, mobile)).join('');
}

function localeControl(compact = false) {
  return `<div class="cx-locale${compact ? ' cx-locale--drawer' : ''}" ${aria('Language', '语言')}><button type="button" data-cx-locale="en">EN</button><button type="button" data-cx-locale="zh-Hans">中文</button></div>`;
}

function headerMarkup(active, state) {
  return `<header class="cx-shell-header" data-open="false" data-cx-shell-region="header">
    <div class="cx-container cx-shell-header__inner">
      <a class="cx-brand" href="/" ${aria('PHI OS home', 'PHI OS 首页')}><img data-cx-asset="LOGO-009" data-cx-asset-auto="contrast" alt="PHI OS"><span class="r5-brand-fallback" data-cx-asset-fallback>PHI OS</span></a>
      <nav class="cx-primary-nav" ${aria('Primary navigation', '主导航')}>${navLinks(active)}</nav>
      <div class="cx-utilities">${utilityControls(state)}${localeControl()}</div>
      <a class="r5-mobile-account" href="/account/" ${aria('Account','账户')}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/></svg><span ${t('Account','账户')}>Account</span></a>
      <button class="cx-menu-button" type="button" data-cx-menu data-cx-dialog-open="cx-shell-navigation" aria-controls="cx-shell-navigation" aria-expanded="false" ${aria('Open menu', '打开菜单')}><span ${t('Menu', '菜单')}>Menu</span></button>
    </div>
  </header>`;
}

function navigationDrawerMarkup(active, state) {
  return `<dialog class="cx-shell-drawer cx-shell-drawer--navigation" id="cx-shell-navigation" aria-labelledby="cx-shell-navigation-title">
    <div class="cx-shell-drawer__body">
      <div class="cx-shell-drawer__bar"><strong id="cx-shell-navigation-title" ${t('Navigate PHI OS', '浏览 PHI OS')}>Navigate PHI OS</strong><button class="cx-button cx-button--icon cx-button--quiet" type="button" data-cx-dialog-close ${aria('Close menu', '关闭菜单')}>×</button></div>
      <nav class="cx-drawer-nav" aria-label="Mobile primary">${navLinks(active, 'cx-drawer-link')}</nav>
      <div class="cx-drawer-utilities">${CX_NAVIGATION.utilities.filter(item=>item.id!=='ACCOUNT').map(item=>utilityControl(item,state,true)).join('')}</div>
      ${localeControl(true)}
    </div>
  </dialog>`;
}

function searchDrawerMarkup() {
  return `<dialog class="cx-shell-drawer cx-shell-drawer--utility" id="cx-shell-search" aria-labelledby="cx-shell-search-title">
    <div class="cx-shell-drawer__body">
      <div class="cx-shell-drawer__bar"><div><p class="cx-eyebrow" ${t('SEARCH', '搜索')}>SEARCH</p><h2 class="cx-heading-2" id="cx-shell-search-title" ${t('Find articles, books and figures.', '查找文章、书籍与图示。')}>Find articles, books and figures.</h2></div><button class="cx-button cx-button--icon cx-button--quiet" type="button" data-cx-dialog-close ${aria('Close search', '关闭搜索')}>×</button></div>
      <p class="cx-body cx-muted" ${t('Search PHI OS books, articles, figures and concepts. Open a result to read it, or carry that source into Ask.', '搜索 PHI OS 的书籍、文章、图示与概念；打开结果继续阅读，也可以把这个来源带入 Ask。')}>Search PHI OS books, articles, figures and concepts. Open a result to read it, or carry that source into Ask.</p>
      <form class="cx-shell-utility-form" action="/search/" method="get" role="search">
        <label class="cx-field"><span ${t('What are you looking for?', '你想查找什么？')}>What are you looking for?</span><input class="cx-input" type="search" name="q" maxlength="300" autocomplete="off" ${aria('Search PHI OS knowledge', '搜索 PHI OS 知识')} data-cx-en-placeholder="Search books, articles and concepts…" data-cx-zh-placeholder="搜索书籍、文章与概念……" placeholder="Search books, articles and concepts…"></label>
        <button class="cx-button cx-button--primary" type="submit" ${t('Search', '搜索')}>Search</button>
      </form>
      <a class="cx-button cx-button--text" href="/search/" data-cx-nav-link ${t('Open full search', '打开完整搜索')}>Open full search</a>
    </div>
  </dialog>`;
}

function askDrawerMarkup() {
  return `<dialog class="cx-shell-drawer cx-shell-drawer--utility" id="cx-shell-ask" aria-labelledby="cx-shell-ask-title">
    <div class="cx-shell-drawer__body">
      <div class="cx-shell-drawer__bar"><div><p class="cx-eyebrow" ${t('ASK PHI OS', '向 PHI OS 提问')}>ASK PHI OS</p><h2 class="cx-heading-2" id="cx-shell-ask-title" ${t('Start with one question.', '从一个问题开始。')}>Start with one question.</h2></div><button class="cx-button cx-button--icon cx-button--quiet" type="button" data-cx-dialog-close ${aria('Close Ask PHI OS', '关闭提问')}>×</button></div>
      <p class="cx-body cx-muted" ${t('Ask one question, then choose which available knowledge or personal context may be used. You can review the selected context before sending.', '提出一个问题，再选择本次可以使用哪些知识或个人情境；送出前，你可以先确认所选情境。')}>Ask one question, then choose which available knowledge or personal context may be used. You can review the selected context before sending.</p>
      <form class="cx-shell-utility-form" action="/knowledge/ask/" method="get">
        <label class="cx-field"><span ${t('What are you trying to understand?', '你正在试图理解什么？')}>What are you trying to understand?</span><textarea class="cx-textarea" name="q" maxlength="500" required data-cx-en-placeholder="What feels uncertain, current, or important?" data-cx-zh-placeholder="现在有什么不确定、正在发生，或对你很重要？" placeholder="What feels uncertain, current, or important?"></textarea></label>
        <button class="cx-button cx-button--primary" type="submit" ${t('Ask PHI OS', '向 PHI OS 提问')}>Ask PHI OS</button>
      </form>
      <a class="cx-button cx-button--text" href="/knowledge/ask/" data-cx-nav-link ${t('Open Ask PHI OS', '打开提问')}>Open Ask PHI OS</a>
    </div>
  </dialog>`;
}


function installSearchDrawerNavigation(scope = document) {
  const form = scope.querySelector('#cx-shell-search form[action="/search/"]');
  if (!form || form.dataset.cxSearchNavigationInstalled === 'true') return;
  form.dataset.cxSearchNavigationInstalled = 'true';
  const input = form.querySelector('input[name="q"]');
  const openLink = scope.querySelector('#cx-shell-search a[href="/search/"]');
  const destination = value => {
    const q = String(value || '').trim();
    const navigation=knowledgeNavigationIntent(q,document.documentElement.lang);if(navigation)return navigation.href;
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    const suffix = params.toString();
    return `/search/${suffix ? `?${suffix}` : ''}`;
  };
  const syncOpenLink = () => { if (openLink) openLink.href = destination(input?.value); };
  input?.addEventListener('input', syncOpenLink);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const dialog = form.closest('dialog');
    if (dialog?.open) dialog.close('navigate');
    location.assign(destination(input?.value));
  });
  syncOpenLink();
}

function installAskDrawerNavigation(scope = document) {
  const form = scope.querySelector('#cx-shell-ask form[action="/knowledge/ask/"]');
  if (!form || form.dataset.cxAskNavigationInstalled === 'true') return;
  form.dataset.cxAskNavigationInstalled = 'true';
  const textarea = form.querySelector('textarea[name="q"]');
  const openLink = scope.querySelector('#cx-shell-ask a[href="/knowledge/ask/"]');
  const destination = () => '/knowledge/ask/';
  const syncOpenLink = () => { if (openLink) openLink.href = destination(textarea?.value); };
  textarea?.addEventListener('input', syncOpenLink);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const q = String(textarea?.value || '').trim();
    if (!q) { textarea?.focus(); return; }
    if(form.getAttribute('aria-busy')==='true')return;
    let result=form.parentElement.querySelector('[data-ask-r1-result]');if(!result){result=document.createElement('section');result.dataset.askR1Result='';form.after(result);}
    form.setAttribute('aria-busy','true');
    try{const response=await fetch('/api/client-intent-route?'+new URLSearchParams({q,locale:document.documentElement.lang}),{cache:'no-store',signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'});const payload=await response.json();if(!response.ok||!payload.ok)throw Error('ENTRY_UNAVAILABLE');renderEntryResult(result,payload.route,{retry:()=>form.requestSubmit(),clarify:()=>textarea?.focus()});}
    catch{renderEntryResult(result,{outcome:'SERVICE_FAILURE',primaryAction:{kind:'RETRY',label:document.documentElement.lang==='zh-Hans'?'重试':'Retry'}},{retry:()=>form.requestSubmit(),clarify:()=>textarea?.focus()});}
    finally{form.setAttribute('aria-busy','false');}
  });
  syncOpenLink();
}

function footerLink(href, en, zh) {
  return `<a href="${href}" ${t(en, zh)}>${en}</a>`;
}

function footerMarkup() {
  return `<footer class="cx-shell-footer" data-cx-shell-region="footer"><div class="cx-container cx-shell-footer__grid">
    <div class="cx-stack"><a class="cx-brand" href="/" ${aria('PHI OS home', 'PHI OS 首页')}><img data-cx-asset="LOGO-006" alt="PHI OS"><span class="cx-visually-hidden" data-cx-asset-fallback>PHI OS</span></a><p class="cx-meta" ${t('Reality changes. Your understanding should be able to change with it.', '现实会继续变化，你的理解也应该能够随之更新。')}>Reality changes. Your understanding should be able to change with it.</p></div>
    <div><p class="cx-eyebrow" ${t('Navigate', '浏览')}>Navigate</p><p class="cx-meta">${footerLink('/about/founder/', 'About PHI OS', '关于 PHI OS')}<br>${footerLink('/reality/', 'My Reality', '我的现实')}<br>${footerLink('/#six-perspectives', 'Six Perspectives', '六个主体')}<br>${footerLink('/perspectives/personal/', 'Personal methods', '个人方法')}</p></div>
    <div><p class="cx-eyebrow" ${t('Explore', '探索')}>Explore</p><p class="cx-meta">${footerLink('/articles/', 'Articles', '文章')}<br>${footerLink('/academy/', 'Watch and learn', '观看与学习')}<br>${footerLink('/books/', 'Books', '书籍')}<br>${footerLink('/search/', 'Search', '搜索')}<br>${footerLink('/knowledge/ask/', 'Ask PHI OS', '向 PHI OS 提问')}</p></div>
    <div><p class="cx-eyebrow" ${t('Continue', '继续')}>Continue</p><p class="cx-meta">${footerLink('/professional/', 'Professional services', '专业服务')}<br>${footerLink('/professional/financial/', 'Financial & Will planning', '财务与遗嘱资料整理')}<br>${footerLink('/account/', 'Account', '账户')}<br>${footerLink('/terms', 'Terms', '条款')} · ${footerLink('/privacy', 'Privacy', '隐私')}</p></div>
  </div></footer>`;
}

function shellChrome(active, state) {
  return `${headerMarkup(active, state)}${navigationDrawerMarkup(active, state)}${searchDrawerMarkup()}${askDrawerMarkup()}`;
}

export async function initializeCustomerShell(scope = document) {
  const active = document.body.dataset.cxNav || '';
  const state = presentedAccountState(document);
  const head = scope.querySelector('[data-cx-header]');
  if (head) head.outerHTML = shellChrome(active, state);
  const foot = scope.querySelector('[data-cx-footer]');
  if (foot) foot.outerHTML = footerMarkup();

  ensureCanonicalPhiosFavicon();
  ensurePhiosWebManifest();
  installCustomerDialogs(scope);
  installNavigationToggle(scope.querySelector('.cx-shell-header'), scope);
  installLocaleControls(scope);
  installSalesCurrencyControls(scope);
  installSearchDrawerNavigation(scope);
  installAskDrawerNavigation(scope);
  installExpandableFigures(scope);
  // Offscreen lazy images may load only after scrolling. Shell readiness and
  // method controls must not wait for every image on the page.
  void hydrateCustomerAssets(scope).catch(error => console.error('CX_ASSET_HYDRATION_FAILED', error));
  void hydrateSevenVolumeAssets(scope).catch(error => console.error('CX_SEVEN_VOLUME_ASSET_HYDRATION_FAILED', error));
  await installStaticAtmosphere(scope);

  document.documentElement.dataset.cxShell = 'ready';
  document.documentElement.dataset.cxAccountPresentation = state;
}

initializeCustomerShell().then(async () => {
  if (document.body.dataset.cxSurface === 'SYMBOLIC_ICHING') {
    await import('./surfaces/iching-customer-entry.js');
  }
  if(document.body.dataset.cxSurface==='ICHING_FULL_PRODUCTION') {
    await import('./surfaces/iching-run-cutover.js');
    if (document.body.dataset.ichingRunCutover === 'redirecting') return;
    return import('./surfaces/iching-casting.js');
  }
}).catch(error => console.error('CX_SHELL_INITIALIZATION_FAILED', error));

// The approved layouts apply only to these customer routes, never the homepage.
if (/^\/(?:perspectives\/personal(?:\/(?:astrology|bazi|ziwei|human-design|numerology))?|professional(?:\/(?:financial|appointments))?|subjects\/(?:personal|family|team|business|institution|country)|reality)\/?(?:index\.html)?$/.test(location.pathname)) {
  import('./surfaces/approved-cx.js').catch(error=>console.error('CUSTOMER_LAYOUT_FAILED', error));
}
