import catalog from '../../content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json';
import covers from '../../content/academy/academy-learning-runtime/registries/video-cover-assets-v1.json';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Metadata for the original course page, not a separate page or media proxy.
export async function onRequestGet(context){
 const u=new URL(context.request.url);if(!['/academy','/academy/'].includes(u.pathname))return context.next();
 const course=catalog.items.find(c=>c.id===u.searchParams.get('course'));if(!course)return context.next();
 const locale=['zh','zh-Hans'].includes(u.searchParams.get('locale'))?'zh-Hans':'en',zh=locale==='zh-Hans';
 const title=(zh?course.titleZh:course.titleEn)+' · PHI OS Academy',description=zh?course.summaryZh:course.summaryEn;
 const cover=covers.entries.find(e=>e.courseId===course.id&&e.locale===locale&&e.available)?.publicUrl;
 const canonical='https://getphios.com/academy/?course='+encodeURIComponent(course.id)+'&locale='+locale;
 const response=await context.env.ASSETS.fetch(new Request(u.origin+'/academy/',{method:'GET'}));
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response;
 let html=await response.text();html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<meta\b(?=[^>]*(?:name=["']description["']|property=["']og:[^"']*["']|name=["']twitter:[^"']*["']))[^>]*>/gi,'').replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/gi,'').replace(/<html\b([^>]*)\blang=["'][^"']*["']/i,`<html$1lang="${locale}"`);
 const head=`<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}"><meta name="twitter:card" content="summary_large_image">${cover?`<meta property="og:image" content="${esc(new URL(cover,'https://getphios.com').href)}">`:''}`;
 html=html.replace('</head>',head+'</head>');const headers=new Headers(response.headers);for(const k of ['content-length','content-encoding','etag'])headers.delete(k);headers.set('Content-Language',locale);headers.set('Cache-Control','public, max-age=60');return new Response(html,{status:200,headers});
}
