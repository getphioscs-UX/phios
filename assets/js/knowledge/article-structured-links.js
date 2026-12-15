export async function mountArticleStructuredLinks(host,article){
 await mountRegisteredArticleFigures(host,article);

 try{const r=await fetch('/content/knowledge/structured/article-figure-reconciliation-v1.json');if(!r.ok)return;const data=await r.json();if(!host.isConnected)return;
 const matching=data.articles.filter(a=>a.locale===article.locale&&(a.href===`/articles/${article.slug}`||a.nodeCodes.includes(article.nodeCode)));
 const ids=new Set(matching.flatMap(a=>a.relatedObjectIds));if(!ids.size)return;
 const section=host.ownerDocument.createElement('section');section.className='knowledge-related';const h=host.ownerDocument.createElement('h2');h.textContent=article.locale==='zh-Hans'?'继续探索这个主题':'Explore this topic';section.append(h);
 const ul=host.ownerDocument.createElement('ul');for(const o of data.explorerLinks.filter(o=>ids.has(o.objectId))){const li=host.ownerDocument.createElement('li'),a=host.ownerDocument.createElement('a');if(!/^\/books\/[a-z-]+\//.test(o.href))continue;a.href=o.href;a.textContent=o.title;li.append(a);ul.append(li);}section.append(ul);host.append(section);
 }catch{/* Existing article reading remains available when optional links are unavailable. */}
}

async function mountRegisteredArticleFigures(host,article){
 const links=article.connections?.relatedFigures||[];
 const ids=new Set(links.map(link=>{try{return new URL(link.href,location.origin).searchParams.get('id')?.replace(/^FIG_/,'');}catch{return null;}}).filter(Boolean));
 if(!ids.size)return;
 try{
  const response=await fetch('/content/web-production/registries/book-public-samples-v1.json');if(!response.ok)return;const registry=await response.json();if(!host.isConnected)return;
  const records=registry.summaryFigureAuthority?.records?.filter(r=>ids.has(r.figureId)&&r.volumeId===article.publicationContext?.bookCode)||[];
  const aside=host.querySelector('.knowledge-article__aside');if(!aside)return;
  for(const record of records){const rendition=record.variants?.[article.locale];if(!rendition?.publicUrl)continue;
   const figure=document.createElement('figure');figure.dataset.articleOriginalFigure=record.figureId;const image=document.createElement('img');image.src=rendition.publicUrl;image.alt=(article.locale==='zh-Hans'?'本册原图 ':'Original volume figure ')+record.figureId;image.loading='lazy';image.tabIndex=0;image.setAttribute('role','button');image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();image.click();}});
   const caption=document.createElement('figcaption');caption.textContent=(article.locale==='zh-Hans'?'本册相关原图 · 点击查看 ':'Related original figure · Open ')+record.figureId;figure.append(image,caption);aside.prepend(figure);
  }
 }catch{/* Optional registered figures do not replace or block the admitted article. */}
}
