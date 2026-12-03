// Original PHI OS geometry consumer only. It never calculates or interprets a chart.
const SOURCE='149b1cb19756e753ae9e6e2bb98145fe9098f60841ca880891ad270ea2ae1d5a';
const ENDPOINT_SOURCE='4c3d7caaf188b2a81f4ab49d69e3f0d3e987c7994d1e11df766123486f4a5186';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pair=x=>[...x].sort((a,b)=>a-b).join('-'),same=(a,b)=>[...a].sort().join('|')===[...b].sort().join('|');
function fail(){throw Error('HD_BASIC_GEOMETRY_INPUT_MISMATCH');}
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=600&&p[1]>=0&&p[1]<=900;
function halves(route){const lengths=route.slice(1).map((p,i)=>Math.hypot(p[0]-route[i][0],p[1]-route[i][1])),half=lengths.reduce((a,b)=>a+b,0)/2;let acc=0;if(!(half>0))fail();for(let i=0;i<lengths.length;i++){if(acc+lengths[i]>=half){const t=(half-acc)/lengths[i],a=route[i],b=route[i+1],mid=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];return [[...route.slice(0,i+1),mid],[...route.slice(i+1).reverse(),mid]];}acc+=lengths[i];}fail();}
export function validateHdBasicGeometry(chart,g){
 if(g?.version!=='HD-FREE-BASIC-GEOMETRY-R1'||g.sourceGeometrySHA256!==SOURCE||g.sourceEndpointSHA256!==ENDPOINT_SOURCE||g.centers?.length!==9||Object.keys(g.gates||{}).length!==64||g.channels?.length!==36)fail();
 const centerIds=g.centers.map(c=>c.id);if(new Set(centerIds).size!==9||g.centers.some(c=>!Array.isArray(c.points)||c.points.length<3||!c.points.every(point)||!point(c.label)||!c.name?.en||!c.name?.zhHans))fail();
 for(let n=1;n<=64;n++){const p=g.gates[n];if(!p||!centerIds.includes(p.center)||!point([p.x,p.y]))fail();}
 if(new Set(g.channels.map(c=>pair(c.gates))).size!==36)fail();
 for(const c of g.channels){if(c.gates?.length!==2||new Set(c.gates).size!==2||c.gates.some(n=>!Number.isInteger(n)||!g.gates[n])||!same(c.centers,c.gates.map(n=>g.gates[n].center))||c.route?.length<2||!c.route?.every(point))fail();}
 if(!Array.isArray(chart?.gates)||new Set(chart.gates).size!==chart.gates.length||chart.gates.some(n=>!Number.isInteger(n)||!g.gates[n])||!Array.isArray(chart.channels)||!Array.isArray(chart.definedCenters)||!Array.isArray(chart.undefinedCenters))fail();
 const active=new Set(chart.gates),complete=g.channels.filter(c=>c.gates.every(n=>active.has(n))),expected=chart.channels.map(c=>pair(c.gates||[]));
 if(new Set(expected).size!==expected.length||!same(expected,complete.map(c=>pair(c.gates))))fail();
 const defined=[...new Set(complete.flatMap(c=>c.centers))],undefinedCenters=centerIds.filter(c=>!defined.includes(c));
 if(!same(defined,chart.definedCenters)||!same(undefinedCenters,chart.undefinedCenters)||chart.definedCenters.length+chart.undefinedCenters.length!==9)fail();
 return {active,defined:new Set(defined),complete:new Set(complete.map(c=>pair(c.gates)))};
}
export function renderHdBasicChart(chart,g,{locale='en'}={}){
 if(!['en','zh-Hans'].includes(locale))fail();const zh=locale==='zh-Hans',state=validateHdBasicGeometry(chart,g),path=r=>r.map((p,i)=>(i?'L':'M')+p.join(',')).join(' ');
 const routes=g.channels.map(c=>{const parts=halves(c.route);return `<g data-basic-channel="${esc(pair(c.gates))}" data-complete="${state.complete.has(pair(c.gates))}"><path d="${path(c.route)}" stroke="#d4d4d4" stroke-width="9" fill="none"/>${c.gates.map((n,i)=>state.active.has(n)?`<path data-basic-gate-arm="${n}" d="${path(parts[i])}" stroke="#222" stroke-width="7" fill="none"/>`:'').join('')}</g>`;}).join('');
 const centers=g.centers.map(c=>`<g data-basic-center="${esc(c.id)}" data-defined="${state.defined.has(c.id)}"><polygon points="${c.points.map(p=>p.join(',')).join(' ')}" fill="${state.defined.has(c.id)?'#444':'#fff'}" stroke="#444" stroke-width="1.5"/><text x="${c.label[0]}" y="${c.label[1]}" text-anchor="middle" font-size="10" fill="${state.defined.has(c.id)?'#fff':'#222'}">${esc(zh?c.name.zhHans:c.name.en)}</text></g>`).join('');
 const gates=Object.entries(g.gates).map(([n,p])=>`<g data-basic-gate="${n}" data-active="${state.active.has(+n)}"><circle cx="${p.x}" cy="${p.y}" r="9" fill="${state.active.has(+n)?'#222':'#fff'}" stroke="#999" stroke-width="0.6"/><text x="${p.x}" y="${p.y+4}" text-anchor="middle" font-size="12.5" fill="${state.active.has(+n)?'#fff':'#333'}">${n}</text></g>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="100%" role="img" aria-label="${zh?'当前计算的单色基础结构图：九中心、64闸门、36通道':'Current calculated monochrome basic structure: nine centers,64 gates,36 channels'}" data-hd-basic-geometry="${esc(g.version)}"><title>${zh?'人类图基础结构':'Human Design basic structure'}</title><rect width="600" height="900" fill="#fffdf8"/>${routes}${centers}${gates}</svg>`;
}
