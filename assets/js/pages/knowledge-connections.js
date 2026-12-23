import {
  getLocale,
  onLocaleChange,
  t
} from '../i18n.js';
import {
  articleHref,
  loadPublishedArticles
} from '../knowledge/published-content.js';

const grids = [...document.querySelectorAll('[data-knowledge-article-grid]')];

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function cardMarkup(article) {
  const url = new URL(articleHref(article), location.origin);
  if (document.body.dataset.bookId) url.searchParams.set('locale', getLocale());
  return `
    <article class="knowledge-card knowledge-article-card">
      <span class="knowledge-chip">${escapeHtml(t('knowledge.articles.published'))}</span>
      <h3>${escapeHtml(article.title)}</h3>
      <p>${escapeHtml(article.summary)}</p>
      <a href="${escapeHtml(url.pathname + url.search + url.hash)}">${escapeHtml(t('knowledge.articles.read'))}</a>
    </article>
  `;
}

async function render() {
  if (!grids.length) return;

  const locale = getLocale();
  try {
    const book = document.body.dataset.bookId?.toUpperCase();
    const useIndex = /^BOOK-[1-4]$/.test(book) && grids.every(grid => !grid.dataset.nodes);
    const articles = useIndex
      ? await import('../knowledge/article-editions.js').then(module => module.bookReadingIndex(book, locale))
      : await loadPublishedArticles(locale);
    if (locale !== getLocale()) return;

    grids.forEach(grid => {
      const limit = Number.parseInt(grid.dataset.limit || '3', 10);
      const requestedNodes = (grid.dataset.nodes || '')
        .split(',')
        .map(value => value.trim())
        .filter(Boolean);
      const selected = requestedNodes.length
        ? articles.filter(article => requestedNodes.includes(article.nodeCode))
        : articles;

      grid.innerHTML = selected
        .slice(0, Number.isFinite(limit) ? limit : 3)
        .map(cardMarkup)
        .join('');
      const section = grid.closest('[data-knowledge-article-section]');
      const heading = section?.querySelector('h2[data-i18n]');
      if (useIndex && heading) heading.textContent = t('knowledge.articles.bookTitle');
      section?.querySelector('.book-reading-list')?.remove();
      if (useIndex && selected.length > limit) {
        const details = document.createElement('details');
        details.className = 'book-reading-list';
        const heading = document.createElement('summary');
        const zh = locale === 'zh-Hans';
        heading.textContent = zh ? '本卷全部相关文章（' + selected.length + '）' : 'All related articles (' + selected.length + ')';
        const search = document.createElement('input');
        search.type = 'search';
        search.placeholder = zh ? '按标题或关键词搜索' : 'Search titles and keywords';
        search.setAttribute('aria-label', search.placeholder);
        const list = document.createElement('ol');
        for (const article of selected) {
          const item = document.createElement('li');
          const link = document.createElement('a');
          const url = new URL(articleHref(article), location.origin);
          url.searchParams.set('locale', locale);
          link.href = url.pathname + url.search + url.hash;
          link.textContent = article.title;
          item.append(link);
          list.append(item);
        }
        const empty = document.createElement('p');
        empty.textContent = zh ? '没有匹配的文章。' : 'No matching articles.';
        empty.hidden = true;
        search.oninput = () => {
          const phrase = search.value.trim().toLowerCase();
          selected.forEach((article, i) => {
            list.children[i].hidden = ![article.title, article.summary].join(' ').toLowerCase().includes(phrase);
          });
          empty.hidden = !!list.querySelector('li:not([hidden])');
        };
        details.append(heading, search, list, empty);
        grid.after(details);
      }
      section?.toggleAttribute(
        'hidden',
        selected.length === 0
      );
    });
  } catch {
    if (locale !== getLocale()) return;
    grids.forEach(grid => {
      grid.innerHTML = '';
      grid.closest('[data-knowledge-article-section]')?.setAttribute('hidden', '');
    });
  }
}

onLocaleChange(render);
render();
