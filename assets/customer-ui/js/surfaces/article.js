import {applyArticleReadingExperience} from './articles-cx-r1.js';
import {initializeI18n} from '../../../js/i18n.js';
import {installNavigationHandoff} from '../navigation-handoff.js';
document.body.setAttribute('data-articles-cx-r1','');
for(const href of [
 '/assets/customer-ui/surfaces/books-cx-r3.css',
 '/assets/customer-ui/surfaces/articles-cx-r1.css'
]){
 const stylesheet=document.createElement('link');
 stylesheet.rel='stylesheet';
 stylesheet.href=href;
 document.head.append(stylesheet);
}
// The current shell owns locale controls. Keep the existing article renderer's
// dictionary state in sync before its locale listener renders the next article.
initializeI18n({locale:document.documentElement.lang,persist:false});
window.addEventListener('phios:localechange',event=>{
 initializeI18n({locale:event.detail?.locale||document.documentElement.lang,persist:false});
});
const articleRoot=document.querySelector('[data-article-slug]');
if(articleRoot){
 const slug=articleRoot.dataset.articleSlug;
 const volume=/^book([56])-/.exec(slug)?.[1];
 let rendered;
 const decorate=()=>{
  const article=articleRoot.querySelector('.knowledge-article');
  if(!article||article===rendered)return;
  rendered=article;
  applyArticleReadingExperience(article,{slug,locale:document.documentElement.lang,publicationContext:{bookCode:volume?'BOOK-'+volume:null}});
  const anchor=location.hash.slice(1);
  if(/^[a-zA-Z0-9_-]+$/.test(anchor)&&!/^manuscript(?:-page-\d+)?$/.test(anchor)){
   requestAnimationFrame(()=>{
    const target=document.getElementById(anchor);
    if(article.isConnected&&target&&article.contains(target))target.scrollIntoView();
   });
  }
 };
 new MutationObserver(decorate).observe(articleRoot,{childList:true});
 decorate();
}
await import('../../../js/pages/article.js');
if(articleRoot?.dataset.articleSlug){const host=document.createElement('section');host.className='cx-card';articleRoot.after(host);installNavigationHandoff(host,{productFamily:'BOOKS',objectId:articleRoot.dataset.articleSlug});}
