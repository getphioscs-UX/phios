import {resolveSelectedArticle} from '../../contextual-ask/contextual-ask-runtime.js';
import {digest} from '../../account/oidc-auth.js';

const articleChapter=/^([a-zA-Z0-9_-]{1,120})-\d+$/;
const articleHref=/^\/articles\/([a-zA-Z0-9_-]{1,120})#[a-zA-Z0-9_-]+$/;

export async function requireCurrentMembershipArticleSources(context, answer) {
  const selector=answer?.selectedArticle;
  const bindings=answer?.sourceBinding?.bindings;
  const legacyBinding=Array.isArray(bindings)&&bindings.some(binding=>
    typeof binding?.readingHref==='string'&&binding.readingHref.startsWith('/articles/') ||
    !binding?.chapterDeepLink&&/^[a-z][a-z0-9_-]*-[0-9]+$/.test(binding?.chapterId||''));
  if(selector===undefined&&!legacyBinding)return;
  if(!Array.isArray(bindings)||bindings.length===0)fail('SAVED_ARTICLE_SOURCE_UNAVAILABLE',410);
  if(selector!==undefined&&(!selector||!['KNOWLEDGE','INSTITUTION'].includes(selector.mode)||
      !['en','zh-Hans'].includes(selector.locale)||!selector.version||!/^[-a-zA-Z0-9_]{1,120}$/.test(selector.slug||''))) {
    fail('SAVED_ARTICLE_SOURCE_UNAVAILABLE',410);
  }
  const checked=new Map();
  for (const binding of bindings) {
    if(!binding)fail('SAVED_ARTICLE_SOURCE_UNAVAILABLE',410);
    const href = binding.readingHref;
    const match=articleHref.exec(href||''), chapter=articleChapter.exec(binding.chapterId||'');
    const slug=selector?.slug||chapter?.[1], locale=selector?.locale||binding.sourceLanguage;
    if(!match||!chapter||!slug||match[1]!==slug||chapter[1]!==slug||
        !['en','zh-Hans'].includes(locale)||binding.sourceLanguage!==locale||
        (selector&&selector.version!==binding.sourceVersion)){
      fail('SAVED_ARTICLE_SOURCE_UNAVAILABLE',410);
    }
    const key = slug + ':' + locale;
    if (!checked.has(key)) {
      const article = await resolveSelectedArticle(context.env, slug, locale);
      if (!article?.sourceVersion) fail('SAVED_ARTICLE_SOURCE_UNAVAILABLE', 410);
      if(selector&&(article.publicationScope==='INSTITUTION_INDEPENDENT_RESEARCH')!==(selector.mode==='INSTITUTION')){
        fail('SAVED_ARTICLE_SOURCE_UNAVAILABLE',410);
      }
      checked.set(key, {article, sha256:await digest(JSON.stringify(article.sources))});
    }
    const {article,sha256} = checked.get(key);
    const passage = article.sources.find(source => source.fragmentCode===binding.chapterId && source.href===href);
    if (article.sourceVersion!==binding.sourceVersion || sha256!==binding.sourceSha256 ||
      !passage || await digest(passage.text)!==binding.textSha256) {
      fail('SAVED_ARTICLE_SOURCE_CHANGED', 409);
    }
  }
}

function fail(code,status) {
  throw Object.assign(new Error(code),{code,status});
}
