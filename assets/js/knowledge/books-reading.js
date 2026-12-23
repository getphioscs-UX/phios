export function mountProgress(reader, controls, edition, go, zh) {
  const doc = reader.ownerDocument;
  const win = doc.defaultView;
  const bar = doc.createElement('progress');
  bar.max = edition.pages.length;
  bar.setAttribute('aria-label', zh ? '试读进度' : 'Preview progress');
  const resume = doc.createElement('button');
  resume.type = 'button';
  const key = progressKey(edition);
  let saved = 0;
  try { saved = Number(win.localStorage.getItem(key)); } catch {}
  const canResume = () => Number.isInteger(saved) && saved > 1 && saved <= bar.max;
  resume.textContent = zh ? '继续阅读 · 第 ' + saved + ' 页' : 'Resume at page ' + saved;
  resume.onclick = () => go(saved - 1);
  reader.insertBefore(bar, controls);
  reader.insertBefore(resume, controls);
  return (page, remember) => {
    bar.value = page;
    resume.hidden = !canResume() || page === saved || remember;
    if (remember) {
      saved = page;
      resume.textContent = zh ? '继续阅读 · 第 ' + saved + ' 页' : 'Resume at page ' + saved;
      try { win.localStorage.setItem(key, String(page)); } catch {}
    }
  };
}

const progressKey = edition => 'phios.books.preview.' + edition.editionId + '.' + edition.language;

export function renderReadingStart(host, books, projection, registry, locale) {
  const zh = locale === 'zh-Hans';
  const select = document.createElement('select');
  const label = document.createElement('label');
  label.textContent = zh ? '选择一卷' : 'Choose a volume';
  select.id = 'books-start-volume';
  label.htmlFor = select.id;
  const open = document.createElement('a');
  const preview = document.createElement('a');
  const routes = new Map(projection.books.map(row => [row.bookId, row.route]));
  for (const book of books) {
    if (!routes.has(book.book_id)) continue;
    const option = document.createElement('option');
    option.value = book.book_id;
    option.textContent = book.title[locale];
    select.append(option);
  }
  function refresh() {
    const id = select.value;
    const route = routes.get(id);
    if (!route) return;
    open.href = route + '?locale=' + locale;
    open.textContent = zh ? '阅读本卷介绍' : 'Explore this volume';
    const edition = registry.books.find(row => row.bookId === id)?.editions?.[locale];
    preview.hidden = !edition?.pages?.length;
    preview.removeAttribute('href');
    preview.textContent = '';
    if (preview.hidden) return;
    let page = 1;
    try {
      const saved = Number(localStorage.getItem(progressKey(edition)));
      if (Number.isInteger(saved) && saved > 1 && saved <= edition.pages.length) page = saved;
    } catch {}
    const url = new URL(open.href);
    url.searchParams.set('preview', zh ? 'zh' : 'en');
    url.searchParams.set('page', page);
    url.hash = 'free-samples';
    preview.href = url.pathname + url.search + url.hash;
    preview.textContent = page > 1
      ? (zh ? '继续阅读 · 第 ' + page + ' 页' : 'Resume at page ' + page)
      : (zh ? '免费试读 · ' + edition.pages.length + ' 页' : 'Free preview · ' + edition.pages.length + ' pages');
  }
  select.onchange = refresh;
  host.replaceChildren(label, select, open, preview);
  refresh();
}

export function installBookLayout(doc) {
  const grid = doc.querySelector('[data-cx-book-grid]');
  const id = doc.body.dataset.bookId;
  if (!grid && !id) return;
  const style = doc.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/assets/customer-ui/surfaces/books-reading.css';
  doc.head.append(style);
  if (grid) {
    const start = doc.createElement('div');
    start.dataset.booksStart = '';
    grid.before(start);
  }
  if (!/^book-[2-4]$/.test(id) || doc.querySelector('[data-knowledge-article-grid]')) return;
  const section = doc.createElement('section');
  section.className = 'knowledge-section';
  section.dataset.knowledgeArticleSection = '';
  section.hidden = true;
  const shell = doc.createElement('div');
  shell.className = 'knowledge-shell';
  const heading = doc.createElement('h2');
  heading.dataset.i18n = 'knowledge.articles.bookTitle';
  const articles = doc.createElement('div');
  articles.className = 'knowledge-grid';
  articles.dataset.knowledgeArticleGrid = '';
  shell.append(heading, articles);
  section.append(shell);
  doc.querySelector('#r42-summary-figures')?.after(section);
  import('../pages/knowledge-connections.js');
}

// Keep the existing hero, preview and contextual Ask action independent of the directory.
export function renderBookLinks(doc, locale) {
  const id = doc.body.dataset.bookId;
  const anchor = doc.querySelector('[data-wpr-book-volume]') || doc.querySelector(id ? '#book-main' : '[data-books-start]');
  if (!anchor) return;
  const zh = locale === 'zh-Hans';
  const label = (en, cn) => zh ? cn : en;
  const make = (tag, text) => {
    const el = doc.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  const link = (path, text) => {
    const a = make('a', text);
    const url = new URL(path, doc.location.origin);
    url.searchParams.set('locale', locale);
    a.href = url.pathname + url.search + url.hash;
    return a;
  };
  const old = doc.querySelector('.book-directory');
  const box = make('details');
  box.className = 'book-directory';
  box.open = !!old?.open;
  const title = label('Related articles and PHI OS tools', '延伸阅读与 PHI OS 工具');
  box.append(make('summary', title));
  const nav = make('nav');
  nav.setAttribute('aria-label', title);
  const groups = [
    ['Articles & Books','文章与书籍',[
      ['/articles/', 'Articles','文章'], ['/books/', 'Books','书籍'],
      ['/academy/', 'Academy','学院'], ['/knowledge/ask/', 'Ask PHI OS','问 PHI OS']]],
    ['My Reality','我的现实',[
      ['/reality/', 'My Reality','我的现实'], ['/reality-navigation','Reality Navigation','现实导航'],
      ['/perspectives/personal/','Method reports','方法报告'],
      ['/perspectives/profile/','Profile','个人档案'], ['/account/','Account','账户']]],
    ['Services and research','服务与研究',[
      ['/professional/financial/', 'Financial','财务'], ['/professional/financial/#estate-planning','Will and estate planning','遗嘱与遗产规划'],
      ['/professional/', 'Professional','专业服务'], ['/world/','World Intelligence','世界情报']]],
    ['Six subjects','六类主体',[
      ['/subjects/personal/','Individual','个人'], ['/subjects/family/','Family','家庭'],
      ['/subjects/team/','Team','团队'], ['/subjects/business/','Business','企业'],
      ['/subjects/institution/','Institution','机构'], ['/subjects/country/','Country','国家']]]
  ];
  for (const [en, cn, items] of groups) {
    const group = make('section');
    group.append(make('h3', label(en, cn)));
    for (const [path, english, chinese] of items) group.append(link(path, label(english, chinese)));
    nav.append(group);
  }
  if (id === 'book-7') {
    const more = make('section');
    more.className = 'book-related';
    more.append(make('h3', label('Further reading on observation and evidence', '延伸阅读 · 观察与证据')));
    box.append(more);
    const load = async () => {
      if (!box.open || more.dataset.loaded) return;
      more.dataset.loaded = 'true';
      const {readEdition} = await import('./article-editions.js');
      const slugs = ['why-explanation-does-not-equal-understanding','book5-comparing-civilizations','book6-carrier-migration-projection-thresholds'];
      const rows = await Promise.all(slugs.map(slug => readEdition(slug).catch(() => null)));
      rows.forEach((pair, i) => {
        const row = pair?.[locale];
        if (row?.publicHref === '/articles/' + slugs[i]) more.append(link(row.publicHref, row.title));
      });
      if (!more.querySelector('a')) more.hidden = true;
    };
    box.addEventListener('toggle', load);
    load();
  }
  box.append(nav);
  if (old) old.replaceWith(box);
  else if (id) anchor.after(box);
  else anchor.before(box);
  // The volume controller replaces its own children when the locale changes.
  if (id && id !== 'book-8') {
    anchor.querySelector('[data-book-articles]')?.remove();
    const place = () => {
      const tabs = anchor.querySelector('.book-cx-tabs');
      if (!tabs) return;
      if (tabs.nextElementSibling !== box) tabs.after(box);
      if (tabs.querySelector('[data-book-articles]')) return;
      const articles = make('a', label('Articles','相关文章'));
      articles.dataset.bookArticles = '';
      if (/^book-[1-4]$/.test(id)) {
        const section = doc.querySelector('[data-knowledge-article-section]');
        if (!section) return;
        section.id ||= 'book-articles';
        articles.href = '#' + section.id;
        articles.onclick = () => {
          const list = section.querySelector('.book-reading-list');
          if (list) list.open = true;
          if (section.hidden) articles.href = link('/articles/', '').href;
        };
      } else if (id === 'book-7') {
        articles.textContent = label('Further reading','延伸阅读');
        box.id = 'book-further-reading';
        articles.href = '#book-further-reading';
        articles.onclick = () => { box.open = true; };
      } else {
        articles.href = '#book-parts';
      }
      tabs.append(articles);
    };
    anchor.booksObserver?.disconnect();
    anchor.booksObserver = new MutationObserver(place);
    anchor.booksObserver.observe(anchor, {childList:true});
    place();
  }
}
