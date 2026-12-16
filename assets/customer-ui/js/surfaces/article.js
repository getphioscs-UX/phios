const readingStyle=document.createElement('link');readingStyle.rel='stylesheet';readingStyle.href='/assets/customer-ui/surfaces/books-cx-r3.css';document.head.append(readingStyle);
import {initializeI18n} from '../../../js/i18n.js';
import {installNavigationHandoff} from '../navigation-handoff.js';
// The current shell owns locale controls. Keep the existing article renderer's
// dictionary state in sync before its locale listener renders the next article.
initializeI18n({locale:document.documentElement.lang,persist:false});
window.addEventListener('phios:localechange',event=>{
 initializeI18n({locale:event.detail?.locale||document.documentElement.lang,persist:false});
});
await import('../../../js/pages/article.js');
const articleRoot=document.querySelector('[data-article-slug]');
if(articleRoot?.dataset.articleSlug){const host=document.createElement('section');host.className='cx-card';articleRoot.after(host);installNavigationHandoff(host,{productFamily:'BOOKS',objectId:articleRoot.dataset.articleSlug});}
// Use the original rendered source, never a substitute illustration or a new asset registry.
document.addEventListener('click',event=>{
 const image=event.target.closest('.knowledge-article figure img');if(!image?.currentSrc)return;
 const dialog=document.createElement('dialog');dialog.className='book-original-figure';
 const close=document.createElement('button');close.type='button';close.textContent=document.documentElement.lang==='zh-Hans'?'关闭':'Close';close.onclick=()=>dialog.close();
 const original=document.createElement('img');original.src=image.currentSrc;original.alt=image.alt;
 const link=document.createElement('a');link.href=image.currentSrc;link.target='_blank';link.rel='noopener';link.textContent=document.documentElement.lang==='zh-Hans'?'打开原图':'Open original image';
 dialog.append(close,original,link);document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();image.focus?.();},{once:true});dialog.showModal();
});
