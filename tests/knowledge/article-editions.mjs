// Local targeted regression. Run with node tests/knowledge/article-editions.mjs.
// Optional slug arguments limit the checks to a new intake.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { normalizeArticleForRenderer } from '../../assets/js/knowledge/article-blocks.js';
import { resolvePublishedVisualAsset } from '../../assets/js/knowledge/article-assets.js';

const folder = 'content/knowledge/public/successors/articles-editorial-r1/';
const selected = new Set(process.argv.slice(2));
const checked = new Set();
const localizedHeroes = new Map([
  ['institution-I-A4', 'COUNTRY-PUBLIC-FINANCE'],
  ['institution-I-A5', 'COUNTRY-PUBLIC-FINANCE'],
  ['J-A6', 'COUNTRY-REALITY-SYSTEM'],
  ['W-A6', 'COUNTRY-REALITY-SYSTEM'],
  ['Y-A05', 'COUNTRY-REALITY-SYSTEM'],
]);
const sharedNodes = new Map();
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const originalFetch = globalThis.fetch;
let damaged = false;
globalThis.fetch = async path => {
  assert.match(path, /^\/content\/knowledge\/public\/successors\/articles-editorial-r1\/(?:book-[1-8]-p\d+|institutions-(?:a-e|f-i|j-m|n-q|r-u|v-y))\.json$/);
  return new Response(damaged ? '{}' : readFileSync(path.slice(1)));
};

function checkLocale(row) {
  const article = normalizeArticleForRenderer({...row, shortAnswer: row.hero.lead});
  const key = article.nodeCode + ':' + article.locale;
  const sibling = sharedNodes.get(key);
  if (sibling && sibling.slug !== article.slug &&
      sibling.visualAssets.map(a => a.publicSrc).join() !== article.visualAssets.map(a => a.publicSrc).join()) {
    assert.throws(() => normalizeArticleForRenderer({...article, slug: sibling.slug}), /asset_unavailable/);
  }
  sharedNodes.set(key, article);
  assert.throws(() => normalizeArticleForRenderer({...article, slug: article.slug + '-unknown'}), /asset_unavailable/);
  const blocks = article.sections.flatMap(section => section.blocks);
  const figures = blocks.filter(block => block.type === 'figure');
  assert.equal(article.sections.length, 6);
  assert.ok(article.hero.subtitle.trim() && article.hero.lead.trim() && article.summary.trim());
  assert.ok(figures.length <= 1);
  assert.equal(article.visualAssets.length, 1 + figures.length);
  const resolve = code => resolvePublishedVisualAsset(article.visualAssets, code);
  const hero = resolve(article.hero.assetCode);
  assert.equal(hero.assetType, 'hero_illustration');
  for (const figure of figures) {
    const index = blocks.indexOf(figure);
    assert.equal(blocks[index - 1]?.type, 'paragraph');
    assert.equal(blocks[index + 1]?.type, 'transition');
    assert.ok(blocks[index + 1].text.trim());
    assert.ok(figure.caption.includes(figure.assetCode.split(':').pop()));
    const asset = resolve(figure.assetCode);
    assert.equal(asset.altText, figure.altText);
    assert.equal(asset.publicSrc.includes('/en/'), row.locale === 'en');
  }
  for (const asset of article.visualAssets) {
    assert.equal(asset.locale, article.locale);
    assert.ok(asset.altText.trim());
    for (const delta of [{publicSrc: asset.publicSrc + '?other'}, {locale: 'xx'}, {publicProjection:false}]) {
      const bad = {...article, visualAssets: article.visualAssets.map(a => a === asset ? {...asset,...delta} : a)};
      assert.throws(() => normalizeArticleForRenderer(bad), /asset_unavailable/);
    }
  }
  return [hero.publicSrc, figures[0]?.assetCode, blocks.indexOf(figures[0])];
}

try {
  const { readEdition } = await import('../../assets/js/knowledge/article-editions.js');
  for (const name of readdirSync(folder)) {
    const group = read(folder + name);
    for (const slug of Object.keys(group)) {
      if (selected.size && !selected.has(slug)) continue;
      const pair = await readEdition(slug);
      assert.deepEqual(pair, group[slug]);
      assert.ok(!checked.has(slug));
      checked.add(slug);
      assert.equal(pair.en.nodeCode, pair['zh-Hans'].nodeCode);
      for (const locale of ['en', 'zh-Hans']) {
        const row = pair[locale];
        assert.equal(row.locale, locale);
        assert.equal(row.slug, slug);
        assert.equal(row.publicHref, '/articles/' + slug);
        if (row.publicationScope === 'INSTITUTION_INDEPENDENT_RESEARCH') {
          assert.match(name, /^institutions-/);
          assert.ok(!row.bookCode && !row.partCode);
        } else assert.equal(name, (row.bookCode + '-' + row.partCode).toLowerCase() + '.json');
      }
      const en = checkLocale(pair.en);
      const zh = checkLocale(pair['zh-Hans']);
      const stem = localizedHeroes.get(slug);
      if (stem) {
        assert.ok(en[0].endsWith(stem + '-en-' + (stem.endsWith('FINANCE') ? 'v3' : 'v1') + '.webp'));
        assert.ok(zh[0].endsWith(stem + '-zh-' + (stem.endsWith('FINANCE') ? 'v2' : 'v1') + '.webp'));
        assert.deepEqual(en.slice(1), zh.slice(1));
        const swapped = pair.en.visualAssets.map(asset => asset.assetType === 'hero_illustration'
          ? {...asset, publicSrc: zh[0]} : asset);
        assert.throws(() => normalizeArticleForRenderer({...pair.en, visualAssets: swapped}), /asset_unavailable/);
      } else {
        assert.deepEqual(en, zh);
      }
    }
  }
  // Direct published projections use the same renderer and asset admission.
  const publicPath = 'content/knowledge/public/visual-articles/';
  for (const name of readdirSync(publicPath + 'en')) {
    const slug = name.replace(/\.json$/, '');
    if (selected.size && !selected.has(slug)) continue;
    const en = read(publicPath + 'en/' + name);
    if (!en.hero?.assetCode?.startsWith('HERO:')) continue;
    const zh = read(publicPath + 'zh-Hans/' + name);
    assert.ok(!checked.has(slug));
    checked.add(slug);
    assert.deepEqual(checkLocale(en), checkLocale(zh));
  }
  assert.ok(checked.size);
  for (const slug of selected) assert.ok(checked.has(slug), slug);
  const example = Object.keys(read(folder + readdirSync(folder)[0]))[0];
  damaged = true;
  await assert.rejects(readEdition(example), /Invalid reading edition/);
  assert.equal(await readEdition('not-an-article'), null);
  console.log('PASS bilingual editions and media admission', checked.size);
} finally {
  globalThis.fetch = originalFetch;
}
