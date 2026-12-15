import {academyLearningProjection} from '../academy/paid-course-access.js';
import {json} from '../commerce/commerce-http.js';
export async function onRequest(context){
 if(context.request.method!=='GET')return json({ok:false,code:'METHOD_NOT_ALLOWED'},405,{Allow:'GET'});
 try{return json({ok:true,courses:await academyLearningProjection(context),progressAvailable:false});}catch(e){return json({ok:false,code:e.code||'ACADEMY_ACCOUNT_UNAVAILABLE'},e.status||503);}
}
