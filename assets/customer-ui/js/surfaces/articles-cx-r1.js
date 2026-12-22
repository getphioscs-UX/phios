import { illustratedHeaderFor } from '../../../js/knowledge/article-assets.js';
import {articleFigures} from './articles-cx-r1-figures.js';

const r2='https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev';
let dialog;
let returnFocus;

function openFigure(src,alt,button,zh){
  if(!dialog){
    dialog=document.createElement('dialog');
    dialog.className='cx-article-figure-dialog';
    const close=document.createElement('button');
    close.type='button';
    close.addEventListener('click',()=>dialog.close());
    const original=document.createElement('a');
    original.target='_blank';
    original.rel='noopener';
    dialog.append(close,document.createElement('img'),original);
    dialog.addEventListener('close',()=>{
      dialog.querySelector('img').removeAttribute('src');
      dialog.querySelector('a').removeAttribute('href');
      returnFocus?.focus();
      returnFocus=null;
    });
    document.body.append(dialog);
  }
  returnFocus=button;
  const close=dialog.querySelector('button');
  close.textContent=zh?'关闭图示':'Close figure';
  dialog.setAttribute('aria-label',alt||(zh?'完整图示':'Full figure'));
  const image=dialog.querySelector('img');
  image.src=src;
  image.alt=alt;
  const original=dialog.querySelector('a');
  original.href=src;
  original.textContent=zh?'打开原图':'Open original image';
  if(!dialog.open)dialog.showModal();
  close.focus();
}

function removeRepeatedOpeningLead(articleElement, article) {
  if (!['BOOK-5', 'BOOK-6'].includes(article.publicationContext?.bookCode)) return;
  const lead = articleElement.querySelector('.knowledge-article__answer');
  const opening = articleElement.querySelector('.knowledge-article__body section > p');
  const normalize = text => text.replace(/\s+/gu, ' ').trim();
  if (lead && opening && normalize(lead.textContent) === normalize(opening.textContent)) {
    lead.remove();
  }
}

export function applyArticleReadingExperience(articleElement,article){
  const illustrated = illustratedHeaderFor(articleElement.querySelector('.knowledge-article__hero-visual picture'));
  if (illustrated) presentIllustratedArticle(articleElement, illustrated);
  removeRepeatedOpeningLead(articleElement, article);
  const zh=article.locale==='zh-Hans';
  articleElement.addEventListener('click', event=>{
    const image=event.target.closest?.('figure img');
    const figure=image?.closest('figure');
    const src=image?.currentSrc;
    if(!src||!/^https?:\/\//i.test(src)||figure.querySelector('a[data-vr2-inspect]'))return;
    const trigger=figure.querySelector('button[data-article-enlarge]')||image;
    openFigure(src,image.alt,trigger,zh);
  });
  for(const story of illustrated ? [] : articleFigures[article.slug]??[]){
    if(!/^images\/figures\/[A-Za-z0-9/_-]+\.webp$/.test(story.objectKey))continue;
    const section=[...articleElement.querySelectorAll('.knowledge-article__body section')].find(node=>node.id===story.anchor);
    if(!section)continue;
    const figure=document.createElement('figure');
    figure.className='cx-article-figure-story';
    const image=document.createElement('img');
    image.src=r2+'/'+story.objectKey;
    image.width=story.width;
    image.height=story.height;
    image.alt=story.caption[article.locale];
    image.loading='lazy';
    const caption=document.createElement('figcaption');
    caption.textContent=(zh?'概念图示 · ':'Concept illustration · ')+story.caption[article.locale];
    figure.append(image,caption);
    section.append(figure);
  }
  for(const figure of articleElement.querySelectorAll('figure')){
    const image=figure.querySelector('img');
    if(!image?.getAttribute('src'))continue;
    if(figure.querySelector('button,a[data-vr2-inspect]'))continue;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.articleEnlarge='';
    button.className='public-button public-button--quiet';
    button.textContent=zh?'放大原图':'Enlarge figure';
    const open=()=>{
      const src=image.currentSrc||image.src;
      if(/^https?:\/\//i.test(src))openFigure(src,image.alt,button,zh);
    };
    button.addEventListener('click',open);
    figure.append(button);
  }
}

// In approved research these are precise institutional and theoretical terms.
// Preserve just the term when the rest of the text matches the signed edition.
function preserveReadingTerms(element, article) {
  if (article.locale !== 'en') return;
  const terms = /\b(authority|eligibility|entitlement|governed|projections?)\b/gi;
  const labels = {authority: 'responsibility', eligibility: 'readiness', entitlement: 'access',
    governed: 'carefully bounded', projection: 'view', projections: 'views'};
  function mark(selector, values) {
    element.querySelectorAll(selector).forEach((node, index) => {
      const text = values[index];
      if (!text || node.children.length || !text.match(terms)) return;
      const substituted = text.replace(terms, word => labels[word.toLowerCase()]);
      if (node.textContent !== text && node.textContent !== substituted) return;
      node.replaceChildren(...text.split(terms).map((part, i) => {
        if (!(i % 2)) return part;
        const term = document.createElement('span');
        term.setAttribute('data-pxr-technical-ok', '');
        term.textContent = part;
        return term;
      }));
    });
  }
  mark('h1', [article.title]);
  mark('.knowledge-article__answer', [article.subtitle]);
  mark('.article-opening', [article.lead]);
  mark('.article-abstract', [article.summary]);
  mark('.knowledge-article__body section > h2', article.sections.map(section => section.heading));
  const blocks = article.sections.flatMap(section => section.blocks);
  mark('.knowledge-block--paragraph, .knowledge-block--transition',
    blocks.filter(b => b.type === 'paragraph' || b.type === 'transition').map(b => b.text));
}

function presentIllustratedArticle(element, article) {
  element.classList.add('knowledge-article--illustrated');
  const header = element.querySelector('.knowledge-article__header');
  header.querySelector('.knowledge-article__answer').textContent = article.subtitle;
  for (const [name, text] of [['opening', article.lead], ['abstract', article.summary]]) {
    const paragraph = document.createElement('p');
    paragraph.className = 'article-' + name;
    paragraph.textContent = text;
    header.append(paragraph);
  }

  preserveReadingTerms(element, article);
  if (article.focus === '50% 8%') {
    header.querySelector('.knowledge-article__hero-visual img').style.objectPosition = article.focus;
  }
  if (article.figure) {
    element.querySelector('.knowledge-block--figure').id = 'figure-' + article.figure;
  }
  // An existing generic related-figure widget can finish after this edition
  // renders. Keep the article-specific placement as the sole diagram.
  const aside = element.querySelector('.knowledge-article__aside');
  if (aside) {
    const removeExtras = () => {
      for (const extra of aside.querySelectorAll('figure[data-article-original-figure]')) extra.remove();
    };
    removeExtras();
    new MutationObserver(removeExtras).observe(aside, {childList: true});
  }
  const sections = element.querySelectorAll('.knowledge-article__body section');
  article.legacyAnchors.forEach((anchor, index) => {
    if (!/^(article-body|article-section-[1-9]|section-[78]|reading|story-[1-4]|postwar-[1-6])$/.test(anchor)) return;
    const target = document.createElement('span');
    target.id = anchor;
    target.setAttribute('aria-hidden', 'true');
    sections[Math.min(index, sections.length - 1)].prepend(target);
  });
  if (article.furtherReading) {
    const reading = document.createElement('aside');
    reading.className = 'article-abstract';
    const {more, link, desc, scope} = article.furtherReading;
    const title = document.createElement('h2');
    title.textContent = more;
    const book = document.createElement('a');
    book.href = '/book-one';
    book.textContent = link;
    reading.append(title, book);
    for (const value of [desc, scope]) {
      const copy = document.createElement('p');
      copy.textContent = value;
      reading.append(copy);
    }
    element.querySelector('.knowledge-article__body').append(reading);
  }
  // The final section combines the earlier edition's closing sections.
  const conclusion = element.querySelector('.knowledge-article__body section:last-child');
  for (const anchor of article.anchors) {
    if (!/^section-[78]$/.test(anchor)) continue;
    const target = document.createElement('span');
    target.id = anchor;
    target.setAttribute('aria-hidden', 'true');
    conclusion.prepend(target);
  }
}
