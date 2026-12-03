import {resolveSelectedArticle} from '../../contextual-ask/contextual-ask-runtime.js';
import {digest} from '../../account/oidc-auth.js';

const encoder = new TextEncoder();
const ignored = new Set('a an and are did do does for how in is of on or the to was were what when where which who with'.split(' '));
const words = text => [...new Intl.Segmenter(undefined, {granularity:'word'}).segment(text.toLowerCase())]
  .filter(part => part.isWordLike && part.segment.length > 1 && !ignored.has(part.segment))
  .map(part => part.segment);

export async function prepareArticleMembershipAsk(context, input) {
  const article = await resolveSelectedArticle(context.env, input.articleSlug, input.locale);
  const institution = article?.publicationScope === 'INSTITUTION_INDEPENDENT_RESEARCH';
  if (!article?.sourceVersion || institution !== (input.mode === 'INSTITUTION')) {
    throw Object.assign(Error('ARTICLE_CONTEXT_UNAVAILABLE'), {code:'ARTICLE_CONTEXT_UNAVAILABLE', status:404});
  }
  if (article.sourceVersion !== input.expectedSourceVersion) {
    throw Object.assign(Error('ARTICLE_CONTEXT_VERSION_CHANGED'), {code:'ARTICLE_CONTEXT_VERSION_CHANGED', status:409});
  }
  const terms = [...new Set(words(input.question))];
  const ranked = article.sources.filter(source => encoder.encode(source.text).length <= 6000)
    .map(source => {
      const sourceTerms = new Set(words(source.text));
      const score = terms.reduce((sum, term) => sum + (sourceTerms.has(term) ? (/^\d{4}$/.test(term) ? 4 : 1) : 0), 0);
      return {source, score};
    }).sort((a, b) => b.score - a.score);
  const passage = ranked[0]?.score > 0 ? ranked[0].source : null;
  if (!passage) throw Object.assign(Error('ARTICLE_SOURCE_INSUFFICIENT'), {code:'ARTICLE_SOURCE_INSUFFICIENT', status:422});
  const sources = [{
    id:'S1',
    sourceCode:passage.sourceId,
    sourceVersion:article.sourceVersion,
    sourceSha256:await digest(JSON.stringify(article.sources)),
    chapterId:passage.fragmentCode,
    sourceLanguage:article.locale,
    readingHref:passage.href,
    text:passage.text,
    support:{textSha256:await digest(passage.text)}
  }];
  const pack = {
    question:input.question,
    locale:input.locale,
    constraints:{sourceMeaning:institution ? 'PUBLISHED_INSTITUTION_RESEARCH' : 'PUBLISHED_KNOWLEDGE_ARTICLE'},
    sources
  };
  pack.packDigest = await digest(JSON.stringify(pack));
  return {pack};
}
