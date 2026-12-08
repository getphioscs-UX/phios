import fs from 'node:fs';import {createHash} from 'node:crypto';
import {escapeAst} from '../../functions/ast-full-production/ast-figure-escape-v1.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
// Configure only D12 geometry in the existing, hash-pinned renderer. Keep its
// helpers, symbols, labels, colors, relationships and other twelve figures.
// Geometry preparation issues no visual admission. The frozen renderer is never
// edited; formal use requires the original server-only Owner signoff consumer.
export function reflowAstSubjectD12R33(data,{rendererFile,expectedBaseSHA256,geometry=null}){
 if(geometry!==null&&(!geometry||Object.keys(geometry).some(k=>!['rowGap','viewportHeight','legendY','headingBackdrop','captionMode'].includes(k))||!Number.isSafeInteger(geometry.rowGap)||geometry.rowGap<250||geometry.rowGap>400||!Number.isSafeInteger(geometry.viewportHeight)||geometry.viewportHeight<720||geometry.viewportHeight>1100||!Number.isSafeInteger(geometry.legendY)||geometry.legendY<640||geometry.legendY>700||geometry.headingBackdrop!==undefined&&typeof geometry.headingBackdrop!=='boolean'||geometry.captionMode!==undefined&&geometry.captionMode!=='SOURCE_SUPPORT'))throw Error('AST_D12_GEOMETRY_OPTIONS_INVALID');
 const raw=fs.readFileSync(rendererFile,'utf8');if(hash(raw)!==expectedBaseSHA256)throw Error('AST_D12_BASE_RENDERER_DRIFT');
 const start=raw.indexOf('function pressure(d){'),end=raw.indexOf('\nfunction opportunity(d)',start);if(start<0||end<0)throw Error('AST_D12_NATIVE_RENDERER_SHAPE_CHANGED');
 let body=raw.slice(start,end);const patches=[
 ['const cx=190+i*340;','const cx=houses.length<=2?190+i*340:130+(i%3)*230,cy=houses.length<=2?275:190+Math.floor(i/3)*250,rr=houses.length<=2?132:100;'],
 ['circle(cx,275,132,','circle(cx,cy,rr,'],['text(cx,117,','text(cx,cy-rr-20,'],['75,cx,275)','Math.min(75,rr*.68),cx,cy)'],
 ['pos[k]={x:250+i*160,y:540}','pos[k]={x:250+i*160,y:houses.length<=2?540:720}'],['node(p,k,26)','node(p,k,houses.length<=2?26:22)']];
 if(geometry){
  patches[0][1]=patches[0][1].replace('*250','*'+geometry.rowGap);
  const caption=geometry.captionMode==='SOURCE_SUPPORT'?(data.support.length&&data.support.every(e=>['TRINE','SEXTILE'].includes(e.type))?'青色线：已记录的支持连接':data.support.length?'连线：实际记录的关系':'未记录支持连接'):'青色连接：实际支持桥梁';
  patches.push(["text(360,640,'青色连接：实际支持桥梁',19)","text(360,"+geometry.legendY+",'"+caption+"',19)"]);
  if(geometry.headingBackdrop){
   patches.push(['function pressure(d){','function pressure(d){const d12Headings=[];']);
   patches.push(['+text(cx,cy-rr-20,`第${h}宫`,25);',';d12Headings.push(`<rect x="${cx-68}" y="${cy-rr-48}" width="136" height="40" fill="${T.nodeBg}"/>`+text(cx,cy-rr-20,`第${h}宫`,25));']);
   patches.push(['Object.entries(pos).forEach',"s+=d12Headings.join('');Object.entries(pos).forEach"]);
  }
 }
 for(const[a,b]of patches){if(body.split(a).length!==2)throw Error('AST_D12_PATCH_IDENTITY_MISMATCH');body=body.replace(a,b);}
 const configured=(raw.slice(0,start)+body+raw.slice(end)).replace(/^import .*?;\r?\n/,'').replace(/\bexport /g,'');
 // Only pinned repository source is evaluated, never manuscript/user data.
 const render=new Function('esc',configured+';return renderAstProductionFigure;')(escapeAst),nativeSvg=render('AST-D12',data);
 const svg=geometry?nativeSvg.replace('viewBox="0 0 720 720"','viewBox="0 0 720 '+geometry.viewportHeight+'"'):nativeSvg;
 if(geometry&&!svg.includes('viewBox="0 0 720 '+geometry.viewportHeight+'"'))throw Error('AST_D12_VIEWPORT_SHAPE_CHANGED');
 return {svg,proof:{baseRendererSHA256:hash(raw),configuredRendererSHA256:hash(configured),patches:patches.map(([from,to])=>({from,to})),sourceDataSHA256:hash(JSON.stringify(data)),sameNativeDrawingPrimitives:!geometry?.headingBackdrop,sourceFileWritten:false,visualAcceptance:'PENDING_R33_D12_GEOMETRY_ONLY',...(geometry?{geometryOptions:{...geometry},viewportOnlyAdjustment:geometry.viewportHeight!==720,headingBackdropsOnly:geometry.headingBackdrop===true}:{} )}};
}
