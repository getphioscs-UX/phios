import {mountProgress} from './books-reading.js';
export function renderBookPublicSamples(host,book,locale='en'){
 const doc=host.ownerDocument,win=doc.defaultView,zh=locale==='zh-Hans',pair=(en,cn)=>zh?cn:en;
 host._disposeBookReader?.();host.replaceChildren();
 const requested=new URL(win.location.href).searchParams.get('preview');
 const language=requested==='en'?'en':requested==='zh'?'zh-Hans':(book.previewLanguage||locale);
 const edition=book.figuresOnly?null:book.editions?.[language];
 const pages=edition?.pages?.map(p=>p.url)||book.previewPages||[],englishPreview=edition?.language==='en'||book.previewLanguage==='en';
 if(englishPreview&&pages.length)host.dataset.bookEnglishPreview=book.bookId;else delete host.dataset.bookEnglishPreview;
 const heading=doc.createElement('h2');heading.id=englishPreview?'free-english-preview':'free-reading-preview';heading.textContent=pair(pages.length?'Free book preview':'Volume summary figures',pages.length?'免费试读':'本册总结图');host.append(heading);
 if(pages.length){
 const reader=doc.createElement('section');reader.className='book-preview-reader';reader.tabIndex=0;reader.setAttribute('aria-label',pair('Book preview reader','书籍试读阅读器'));
 const note=doc.createElement('p');note.textContent=pair(`${englishPreview?'English':'Chinese'} edition · ${pages.length} preview pages. This preview does not unlock the full book.`,`${englishPreview?'英文':'中文'}版 · ${pages.length} 页公开试读。试读不包含完整电子书权益。`);
 const choice=doc.createElement('nav');choice.setAttribute('aria-label',pair('Preview edition','试读版本'));
 for(const [key,label] of [['en','English edition'],['zh','简体中文版']]){if(!book.editions?.[key==='en'?'en':'zh-Hans'])continue;const a=doc.createElement('a'),u=new URL(win.location.href);u.searchParams.set('preview',key);u.searchParams.set('page','1');u.hash='free-samples';a.href=u.pathname+u.search+u.hash;a.textContent=label;a.lang=key==='en'?'en':'zh-Hans';if((key==='en')===englishPreview)a.setAttribute('aria-current','true');choice.append(a);}
 const button=label=>{const b=doc.createElement('button');b.type='button';b.textContent=label;return b;};
 const controls=doc.createElement('div');controls.className='book-preview-reader__controls';controls.dataset.bookPreviewControls='';
 const prev=button(pair('Previous','上一页')),next=button(pair('Next','下一页')),select=doc.createElement('select');select.setAttribute('aria-label',pair('Preview page','试读页码'));
 pages.forEach((_,i)=>{const o=doc.createElement('option');o.value=i;o.textContent=`${i+1} / ${pages.length}`;select.append(o);});
 const smaller=button('−'),larger=button('+'),fit=button(pair('Fit page','适合页面')),full=button(pair('Full screen','全屏'));smaller.setAttribute('aria-label',pair('Zoom out','缩小'));larger.setAttribute('aria-label',pair('Zoom in','放大'));
 const viewport=doc.createElement('div');viewport.className='book-preview-reader__viewport';
 const image=doc.createElement('img');image.dataset.bookPreviewImage='';image.loading='lazy';image.decoding='async';viewport.append(image);
 const status=doc.createElement('p');status.dataset.bookPreviewStatus='';status.setAttribute('role','status');
 const original=doc.createElement('a');original.dataset.bookPreviewFullSize='';original.target='_blank';original.rel='noopener noreferrer';original.textContent=pair('Open original page','打开原始页面');
 const copy=button(pair('Copy this page link','复制本页链接')),back=doc.createElement('a');back.dataset.bookPreviewReturn='';back.href='#book-main';back.textContent=pair('Return to book introduction','返回本册介绍');
 const landmarks=doc.createElement('nav');landmarks.className='book-preview-reader__landmarks';landmarks.setAttribute('aria-label',pair('Publication pages','出版资料页'));
 const labels={'front-cover':['Cover','封面'],'title-page':['Title page','题名页'],copyright:['Copyright','版权页'],'reading-map':['Reading map','阅读导图'],preface:['Preface','前言'],contents:['Contents','目录'],synopsis:['Synopsis','本册简介']};
 const readIndex=()=>{const n=Number(new URL(win.location.href).searchParams.get('page'));return Number.isInteger(n)&&n>=1&&n<=pages.length?n-1:0;};let index=readIndex(),zoom=1;
 const link=()=>{const u=new URL(win.location.href);u.searchParams.set('preview',englishPreview?'en':'zh');u.searchParams.set('page',index+1);u.hash='free-samples';return u;};
 const show=(push=false)=>{updateProgress(index+1,push);select.value=index;prev.disabled=index===0;next.disabled=index===pages.length-1;image.hidden=false;image.src=pages[index];image.alt=pair(`${englishPreview?'English':'Chinese'} preview, page ${index+1}`,`${englishPreview?'英文':'中文'}试读，第 ${index+1} 页`);original.href=pages[index];status.textContent=pair(`Page ${index+1} of ${pages.length}`,`第 ${index+1} 页，共 ${pages.length} 页`);if(push)win.history.pushState(null,'',link());};
 const go=n=>{const bounded=Math.max(0,Math.min(pages.length-1,n));if(bounded!==index){index=bounded;show(true);}};
 for(const item of edition?.landmarks||[]){const a=doc.createElement('a'),u=new URL(win.location.href);u.searchParams.set('preview',englishPreview?'en':'zh');u.searchParams.set('page',item.page);u.hash='free-samples';a.href=u.pathname+u.search+u.hash;a.textContent=(labels[item.type]||[item.type,item.type])[zh?1:0];a.onclick=e=>{e.preventDefault();go(item.page-1);};landmarks.append(a);}
 prev.onclick=()=>go(index-1);next.onclick=()=>go(index+1);select.onchange=()=>go(Number(select.value));
 const scale=()=>{image.style.width=`${zoom*100}%`;image.style.maxWidth=zoom===1?'900px':'none';};smaller.onclick=()=>{zoom=Math.max(1,zoom-.25);scale();};larger.onclick=()=>{zoom=Math.min(3,zoom+.25);scale();};fit.onclick=()=>{zoom=1;scale();};
 full.onclick=async()=>{try{if(doc.fullscreenElement)await doc.exitFullscreen();else await reader.requestFullscreen();}catch{status.textContent=pair('Full screen is unavailable. Use zoom or open the original page.','当前无法进入全屏，可使用缩放或打开原始页面。');}};
 copy.onclick=async()=>{try{await win.navigator.clipboard.writeText(link().href);status.textContent=pair('Page link copied.','本页链接已复制。');}catch{status.textContent=link().href;}};
 reader.onkeydown=e=>{if(['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName))return;if(e.key==='ArrowRight'){e.preventDefault();go(index+1);}if(e.key==='ArrowLeft'){e.preventDefault();go(index-1);}};
 let start=null;viewport.addEventListener('touchstart',e=>{if(e.touches.length===1)start={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});viewport.addEventListener('touchend',e=>{if(!start||zoom!==1)return;const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;start=null;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.5)go(index+(dx<0?1:-1));},{passive:true});
 image.onerror=()=>{image.hidden=true;status.textContent=pair('This page could not load. Reopen the page or select another page.','此页暂时无法显示，请重开本页或选择其他页。');};
 const pop=()=>{const wanted=new URL(win.location.href).searchParams.get('preview');if(wanted&&(wanted==='en')!==englishPreview){win.location.reload();return;}index=readIndex();show();};win.addEventListener('popstate',pop);host._disposeBookReader=()=>win.removeEventListener('popstate',pop);
 controls.append(prev,select,next,smaller,larger,fit,full);reader.append(note,choice,landmarks,controls,status,viewport,original,copy,back);host.append(reader);
 const updateProgress=edition?mountProgress(reader,controls,edition,go,zh):()=>{};
 scale();show();
 }
 if(book.figures?.length){const title=doc.createElement('h3');title.textContent=zh?'各部分总结图 · 免费预览':'Part summary figures · Free preview';host.append(title);
 for(const f of book.figures){const rendition=f.variants?.[locale], url=f.variants?rendition?.publicUrl:f.url;const details=doc.createElement('details'),summary=doc.createElement('summary');summary.textContent=`${zh?'部分':'Part'} ${f.part} · FIG ${f.number}${f.title?.[locale]?' · '+f.title[locale]:''}`;details.id='summary-'+f.number;details.append(summary);if(f.number==='12E'){const pending=doc.createElement('p');pending.textContent=zh?'中文原图的“第十编”为原有编次，归属为第五册。':'This figure belongs to Book V. The owner-corrected English image is shown.';details.append(pending);}if(!url||f.deliveryState==='MISSING_BUCKET_OBJECT'){const unavailable=doc.createElement('p');unavailable.textContent=zh?'此总结图暂时无法显示，请参阅本册正文。':'This summary figure is temporarily unavailable. Please consult the book text.';details.append(unavailable);host.append(details);continue;}details.addEventListener('toggle',()=>{if(!details.open||details.querySelector('img'))return;const img=doc.createElement('img');img.src=url;img.alt=summary.textContent;img.loading='lazy';img.style.cssText='width:100%;height:auto';const a=doc.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=zh?'查看原图':'Open full image';img.onerror=()=>{img.hidden=true};details.append(img,a);});host.append(details);}
 }
}
