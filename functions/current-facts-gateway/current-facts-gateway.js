import {isCurrentSourceResolver} from '../current-web-authority/current-web-authority-runtime.js';
const clean=v=>String(v??'').trim();
export function classifyCurrentFactNeed(question=''){
 const q=clean(question),topics=[];
 if(/exchange rate|currency rate|\bfx\b|汇率|外汇|美元.*令吉|USD\s*[\/-]\s*MYR/i.test(q))topics.push('FX');
 if(/interest rate|policy rate|\bopr\b|利率/i.test(q))topics.push('INTEREST_RATE');
 if(/financial results|earnings|财务业绩|財務業績|最新业绩|最新業績|财报|財報/i.test(q))topics.push('COMPANY_RESULTS');
 if(/announcement|公告/i.test(q))topics.push('ANNOUNCEMENT');
 if(/government policy|regulation|\bpolicy\b|\blaw\b|政策|法规|法規|监管/i.test(q))topics.push('POLICY');
 if(/share price|stock price|股价|股價/i.test(q))topics.push('LIVE_PRICE');
 if(/weather|temperature|forecast|天气|气温|预报/i.test(q))topics.push('WEATHER');
 if(/latest news|breaking|最新新闻|时事/i.test(q))topics.push('NEWS');
 const entityName=(q.match(/(?:financial results|earnings|announcements?)\s+(?:of|from|by)\s+([^?.]{1,80})/i)?.[1]||q.match(/^(.{1,60}?)(?:的)?(?:最新)?(?:财务业绩|公告)/)?.[1]||'').replace(/的最新$|最新$|的$/,'').trim()||null;
 const required=topics.length>0,personal=/what should i|how should i|my tax|my health|我的税|我的病|我该|我應該|我应该|诊断|诊療/i.test(q);
 return Object.freeze({required,publicFact:required&&!personal,domain:topics.some(x=>['FX','INTEREST_RATE','LIVE_PRICE','COMPANY_RESULTS'].includes(x))?'FINANCIAL_MARKETS':topics.includes('WEATHER')?'WEATHER':'GENERAL_CURRENT',topics,entityName,jurisdiction:/Singapore|新加坡|SGD/i.test(q)?'SG':/Malaysia|马来西亚|馬來西亞|MYR|令吉/i.test(q)?'MY':null,currencyPair:/MYR\s*[\/-]\s*USD|令吉.*兑.*美元/i.test(q)?{base:'MYR',quote:'USD'}:/USD\s*[\/-]\s*MYR|美元.*令吉|USD.*MYR/i.test(q)?{base:'USD',quote:'MYR'}:null});
}
export async function retrieveCurrentFacts({question,env={},sourceResolver,publicFree=true}={}){
 const need=classifyCurrentFactNeed(question),base={domain:need.domain,retrievedAt:null,freshness:null,evidence:[],requestedTopics:need.topics,limitations:[],providerCalls:0};
 if(!need.required)return Object.freeze({...base,state:'NOT_REQUIRED'});
 if(typeof question!=='string'||question.length>2000)return Object.freeze({...base,state:'REJECTED',limitations:['CURRENT_FACTS_QUERY_SIZE_INVALID']});
 if(isCurrentSourceResolver(sourceResolver)){
  try{const r=await sourceResolver.resolve(need);return Object.freeze({...base,state:r.evidence.length?'AVAILABLE':r.conflicts.length?'SOURCE_CONFLICTED':'NO_ADMITTED_EVIDENCE',evidence:r.evidence,freshness:r.evidence.map(x=>x.freshnessState).join(','),rejected:r.rejected,conflicts:r.conflicts,limitations:[...r.rejected.map(x=>x.reason),...r.conflicts.map(x=>x.state)],providerDisclosure:{serverSide:true,browserDirectRetrieval:false,externalRetrieval:false}})}catch(error){return Object.freeze({...base,state:'NO_ADMITTED_EVIDENCE',limitations:[error.code||error.message]})}
 }
 // Source discovery, paid retrieval and admission are separate capabilities.
 // No public free request can start an outbound Provider call, even if configured.
 const endpoint=clean(env.PHIOS_CURRENT_FACTS_ENDPOINT),hosts=clean(env.PHIOS_CURRENT_FACTS_ALLOWED_HOSTS);
 return Object.freeze({...base,state:!endpoint?'PROVIDER_NOT_CONFIGURED':!hosts?'SOURCE_ALLOWLIST_REQUIRED':publicFree?'PUBLIC_FREE_PROVIDER_DISABLED':'PROVIDER_RETRIEVAL_NOT_AUTHORIZED',limitations:['SERVER_RESOLVED_SOURCE_REQUIRED',...(endpoint&&!hosts?['OUTBOUND_HOST_ALLOWLIST_REQUIRED']:[])],providerDisclosure:{externalRetrieval:false,providerCalls:0}});
}
