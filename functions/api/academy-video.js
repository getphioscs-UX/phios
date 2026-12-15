import {academyPrivateVideo} from '../academy/paid-course-access.js';
import {json} from '../commerce/commerce-http.js';
export async function onRequest(context){
 if(!['GET','HEAD'].includes(context.request.method))return json({ok:false,code:'METHOD_NOT_ALLOWED'},405,{Allow:'GET, HEAD'});
 if(context.request.headers.get('sec-fetch-site')==='cross-site')return json({ok:false,code:'ACADEMY_SAME_SITE_REQUIRED'},403);
 try{return await academyPrivateVideo(context);}catch(e){return json({ok:false,code:e.code||'ACADEMY_MEDIA_NOT_READY'},e.status||503);}
}
