import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bookReadingIndex} from '../assets/js/knowledge/article-editions.js';

const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async path => {
    if (path === '/content/knowledge/public/visual-article-release.json' ||
        /^\/content\/knowledge\/public\/visual-articles\/(en|zh-Hans)\/[a-z0-9-]+\.json$/.test(path)) {
      return new Response(await readFile('.' + path));
    }
    assert.match(path, /^\/content\/knowledge\/public\/successors\/articles-editorial-r1\/book-[1-6]-p\d+\.json$/);
    return new Response(await readFile('.' + path));
  };
  for (const locale of ['en', 'zh-Hans']) {
    const routes = new Set();
    for (const [i, count] of [24,35,48,53,42,28].entries()) {
      const book = 'BOOK-' + (i + 1);
      const rows = await bookReadingIndex(book, locale);
      assert.equal(rows.length, count);
      if (i === 4 || i === 5) {
        const path = 'content/knowledge/public/successors/book' + (i+1) + '-publication-v1/visual-article-release.json';
        const manifest = JSON.parse(await readFile(path, 'utf8'));
        const topics = manifest.records.filter(row => row.locale === locale);
        assert.equal(topics.length, rows.length);
        for (const topic of topics) {
          const current = rows.find(row => row.slug === topic.slug);
          assert.equal(current.nodeCode, topic.nodeCode);
          assert.equal(current.publicHref, topic.href);
          assert.equal(current.title, topic.title);
        }
      }
      for (const row of rows) {
        assert.equal(row.bookCode, book);
        assert.equal(row.locale, locale);
        assert.ok(row.title && row.summary && row.nodeCode);
        assert(!routes.has(row.publicHref));
        routes.add(row.publicHref);
        const html = await readFile('.' + row.publicHref + '.html', 'utf8');
        assert(html.includes(row.slug), row.publicHref);
      }
    }
    assert.equal(routes.size, 230);
    assert.deepEqual(await bookReadingIndex('BOOK-8', locale), []);
  }
  globalThis.fetch = async () => new Response('{}');
  await assert.rejects(bookReadingIndex('BOOK-1','en'), /Invalid reading edition/);
  console.log('PASS 230 book article routes in both languages, topic identity and altered content');
} finally {
  globalThis.fetch = originalFetch;
}
