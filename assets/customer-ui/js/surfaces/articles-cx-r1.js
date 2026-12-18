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
  for(const story of articleFigures[article.slug]??[]){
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
