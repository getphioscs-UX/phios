import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';
import {worldQuestionPlan,WORLD_TOPIC_MEASURES} from '../assets/js/pages/civilization-atlas/world-reading-context.js';
import {WORLD_BANK_INDICATORS} from '../functions/_lib/world-bank-observations.js';
import {onRequestPost as world} from '../functions/api/world-question-explanation.js';
import {onRequestPost as ask} from '../functions/api/customer-contextual-ask.js';
globalThis.fetch=()=>{throw Error('NETWORK_AND_PROVIDER_FORBIDDEN');};
const rows=[],root=process.cwd();const check=(name,condition)=>{assert(condition,name);rows.push({name,status:'PASS'});};
const pairs=[
 ['SP.POP.TOTL','population','总人口'],['NY.GDP.MKTP.CD','nominal GDP','名义GDP'],['NY.GDP.MKTP.KD.ZG','real GDP growth','GDP实际增长率'],['FP.CPI.TOTL.ZG','annual inflation','年度通胀率'],
 ['SL.EMP.TOTL.SP.ZS','employment-to-population ratio','就业人口比'],['NE.TRD.GNFS.ZS','trade','贸易'],['SP.URB.TOTL.IN.ZS','urban population','城市人口比例'],['EG.ELC.ACCS.ZS','access to electricity','电力可及人口比'],
 ['EG.FEC.RNEW.ZS','renewable energy','可再生能源'],['IT.NET.USER.ZS','internet users','互联网使用人口比例'],['GC.REV.XGRT.GD.ZS','government revenue','政府收入'],['GC.XPN.TOTL.GD.ZS','government spending','政府支出'],
 ['GC.DOD.TOTL.GD.ZS','government debt','政府债务'],['GC.BAL.CASH.GD.ZS','cash deficit','财政余额'],['NY.GDP.PCAP.CD','GDP per capita','人均GDP'],['NY.GDP.MKTP.KD','constant GDP','实际GDP'],
 ['NY.GDP.MKTP.PP.CD','GDP PPP','GDP购买力平价'],['SL.UEM.TOTL.ZS','unemployment','失业率'],['NE.EXP.GNFS.ZS','exports','出口'],['NE.IMP.GNFS.ZS','imports','进口'],
 ['NV.IND.TOTL.ZS','industry','工业'],['NV.IND.MANF.ZS','manufacturing','制造业'],['NV.AGR.TOTL.ZS','agriculture','农业'],['SP.POP.65UP.TO.ZS','older population','老年人口'],
 ['SP.DYN.LE00.IN','life expectancy','预期寿命'],['SE.SEC.ENRR','school enrolment','教育入学率'],['SH.XPD.CHEX.GD.ZS','health expenditure','医疗支出'],['EG.USE.PCAP.KG.OE','energy use','能源使用'],
 ['NY.GDP.PETR.RT.ZS','oil rents','石油租金'],['AG.PRD.FOOD.XD','food production','粮食生产指数'],['ER.H2O.FWTL.ZS','water withdrawals','淡水取水'],['FI.RES.TOTL.CD','reserves','国际储备'],
 ['PA.NUS.FCRF','annual exchange rate','年均汇率'],['NY.GNS.ICTR.ZS','gross savings','国民储蓄']
];
check('Every existing registered indicator has a routing definition',Object.keys(WORLD_BANK_INDICATORS).length===34&&Object.keys(WORLD_BANK_INDICATORS).every(id=>WORLD_TOPIC_MEASURES.some(([key])=>key===id)));
for(const[id,en,zh]of pairs)for(const[text,locale]of [[en,'en'],[zh,'zh-Hans']]){const p=worldQuestionPlan((locale==='en'?'Malaysia ':'马来西亚')+text+' 2024');check(`${id} ${locale} selects the actual registered measure`,p.indicators.includes(id));}
for(const[q,ids]of [
 ['Brazil Mexico internet access 2023',['IT.NET.USER.ZS']],['比较巴西和墨西哥2023年的互联网使用人口比例',['IT.NET.USER.ZS']],
 ['India Indonesia urban population 2024',['SP.URB.TOTL.IN.ZS']],['比较印度和印度尼西亚2024年的城市人口比例',['SP.URB.TOTL.IN.ZS']],
 ['Malaysia unemployment 2024',['SL.UEM.TOTL.ZS']],['Malaysia GDP per capita 2024',['NY.GDP.PCAP.CD']],['China real GDP growth 2024',['NY.GDP.MKTP.KD.ZG']],
 ['Malaysia renewable energy 2024',['EG.FEC.RNEW.ZS']],['Malaysia agriculture 2024',['NV.AGR.TOTL.ZS']],
 ['Malaysia share of population using the internet 2023',['IT.NET.USER.ZS']],['Malaysia percentage of population living in urban areas 2024',['SP.URB.TOTL.IN.ZS']],
 ['Malaysia percentage of population with access to electricity 2024',['EG.ELC.ACCS.ZS']],['Malaysia GDP in USD 2024',['NY.GDP.MKTP.CD']]
])check(`No unrelated generic measure: ${q}`,JSON.stringify(worldQuestionPlan(q).indicators)===JSON.stringify(ids));
check('A separately requested total population remains alongside urban population',worldQuestionPlan('Malaysia total population and urban population 2024').indicators.includes('SP.POP.TOTL')&&worldQuestionPlan('Malaysia total population and urban population 2024').indicators.includes('SP.URB.TOTL.IN.ZS'));
check('Unknown index never becomes a country overview',worldQuestionPlan('Malaysia happiness index').needsMeasure&&worldQuestionPlan('Malaysia happiness index').indicators.length===0);
check('Country overview only when explicitly requested',worldQuestionPlan('Malaysia overview').indicators.length===3);
const prior=worldQuestionPlan('Brazil Mexico internet access 2023').scope;
check('Vague continuation inherits the actual previous measure',JSON.stringify(worldQuestionPlan('Continue with ten years ago',{previous:prior}).indicators)===JSON.stringify(['IT.NET.USER.ZS']));
check('A new unknown follow-up measure is not replaced by the previous measure',worldQuestionPlan('Continue with the happiness index',{previous:prior}).needsMeasure);
check('An unknown new topic without the word index also cannot inherit old metrics',worldQuestionPlan('Continue with happiness',{previous:prior}).needsMeasure);
const env={ASSETS:{async fetch(req){const p=path.resolve(root,'.'+new URL(req.url).pathname);if(!p.startsWith(root+path.sep))return new Response('',{status:403});try{return new Response(await fs.readFile(p));}catch{return new Response('',{status:404});}}}};
async function query(body,handler=world){const r=await handler({env,request:new Request('http://localhost/api/'+(handler===world?'world-question-explanation':'customer-contextual-ask'),{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost'},body:JSON.stringify(body)}),data:{}});assert.equal(r.status,200);const b=await r.json();return b.explanation||b.worldEvidence;}
for(const[question,locale,id]of [
 ['Compare Brazil and Mexico internet access in 2023','en','IT.NET.USER.ZS'],['比较巴西和墨西哥2023年的互联网使用人口比例','zh-Hans','IT.NET.USER.ZS'],
 ['Compare India and Indonesia urban population in 2024','en','SP.URB.TOTL.IN.ZS'],['比较印度和印度尼西亚2024年的城市人口比例','zh-Hans','SP.URB.TOTL.IN.ZS'],
 ['Compare Kenya and Nigeria unemployment in 2023','en','SL.UEM.TOTL.ZS'],['比较澳大利亚和新西兰2023年的预期寿命','zh-Hans','SP.DYN.LE00.IN']
]){const a=await query({question,locale});check(`Real Handler facts preserve ${id} in ${locale}`,a.evidence.length===2&&a.evidence.every(r=>r.indicatorId===id)&&a.execution.providerCalls===0);if(id==='IT.NET.USER.ZS'&&locale==='en'){const f=await query({question:'Continue with ten years ago',locale,task:'KNOWLEDGE_BASIC',contexts:[{contextType:'KNOWLEDGE'}],worldPublicContext:a.followUp,worldPreviousContext:a.followUp},ask);check('Original Ask follow-up consumes the same internet measure and calendar period',f.evidence.length===2&&f.evidence.every(r=>r.indicatorId===id&&r.year===new Date().getUTCFullYear()-10));}}
const unknown=await query({question:'Compare Brazil and Mexico happiness index in 2023',locale:'en'});check('Unknown Handler request asks for clarification with no substituted facts or Provider call',unknown.state==='CLARIFICATION_REQUIRED'&&unknown.evidence.length===0&&unknown.execution.providerCalls===0);
const changed=await query({question:'Continue with the happiness index',locale:'en',previous:{countries:prior.countries,indicators:prior.indicators,period:prior.period}});check('Unknown new follow-up measure is rejected before unrelated source substitution',changed.state==='CLARIFICATION_REQUIRED'&&changed.evidence.length===0);
const out=process.env.WORLD_GLOBAL_OUTPUT;if(out){await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'MEASURE-BINDING-REGRESSION.json'),JSON.stringify({scope:'EXACT_REAL_SOURCE_AND_HANDLER_ZERO_NETWORK_REGRESSION',results:rows,realProviderCalls:0,realReservations:0,productionWrites:0},null,2));}console.log(JSON.stringify({checks:rows.length,status:'PASS',realProviderCalls:0}));
