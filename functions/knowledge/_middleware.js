import {discoveryTarget} from '../../assets/customer-ui/js/navigation.js';

// The global Access middleware runs first. Ask and all non-discovery paths pass through.
export function onRequest(context){
 const {request}=context;
 if(!['GET','HEAD'].includes(request.method))return context.next();
 const target=discoveryTarget(new URL(request.url));
 if(!target)return context.next();
 return new Response(null,{status:302,headers:{Location:target.href,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
}
