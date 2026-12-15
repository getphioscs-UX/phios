import fs from 'node:fs';
import assert from 'node:assert/strict';
import {executeIChingProductRuntime} from '../functions/iching-product-runtime/iching-product-runtime-v2.js';
import {prepareSymbolicNarrativePack} from '../functions/interpretation-runtime/symbolic-personalized-narrative-r2.js';
import {prepareCommercialSymbolicReportReview} from '../functions/interpretation-runtime/symbolic-commercial-report-review-r1.js';
import {symbolicReportOutputInstructions,validateSymbolicReportDraft} from '../functions/interpretation-runtime/symbolic-formal-report-r1.js';
import {resolveIChingSpecialUse} from '../functions/interpretation-runtime/iching-special-use-r1.js';
import {assertSymbolicPrepaymentSourceCoverage} from '../functions/commerce/symbolic-reading-checkout-binding-r2.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const authorities={hexagramRegistry:read('content/professional/core-method-runtime/iching-hexagram-registry-v1.json'),sourceRegistry:read('content/interpretation/iching/registries/iching-source-registry-v2.json'),perspectiveRegistry:read('content/interpretation/iching/registries/iching-interpretation-perspective-registry-v2.json'),corpus:read('content/interpretation/iching/corpus/iching-public-domain-canonical-corpus-v2.json'),depthCorpus:read('content/interpretation/iching/corpus/iching-depth-admitted-editorial-corpus-v2.json')};
const rows=[];
for(const rawValue of [9,6])for(const locale of ['en','zh-Hans']){
 const question='Explicit synthetic special clause source-contract verification?';
 const result=await executeIChingProductRuntime({method:'I_CHING',question,inputMode:'MANUAL_LINES',lines:Array(6).fill(rawValue),sessionId:'special-zero-cost-'+rawValue,timestamp:'2026-12-14T01:00:00Z',projectionVersion:'1.0.0',locale},authorities);
 const pack=await prepareSymbolicNarrativePack(result,{locale}),before=JSON.stringify({e:pack.confirmedEvidence,p:pack.confirmedProjection});
 const review=await prepareCommercialSymbolicReportReview({topic:'DIRECTION',locale,originalQuestion:question,confirmedQuestion:question,confirmed:true,privacyConsent:true,concern:'Synthetic source consumption only.',situation:'An explicitly synthetic bounded local test.'},pack,{prioritizeApprovedKnowledge:true,excludeLicensedCourses:true});
 assert.equal(JSON.stringify({e:review.snapshot.confirmedEvidence,p:review.snapshot.confirmedProjection}),before);
 const key=rawValue===9?'USE_NINE':'USE_SIX';assert.equal(review.snapshot.specialUseRule.coordinate,key);
 assert.equal(review.snapshot.specialUseRule.ordinarySixLinesIndependentConclusions,false);
 assert.ok(symbolicReportOutputInstructions(review).includes('"'+key+'"'));
 const special=review.snapshot.sourceUnits.find(x=>x.role==='SPECIAL_USE');assert.ok(special.sourceText);assert.ok(special.ownerCommercialKnowledge.symbolicMeaning);
 const refs=[special.evidenceRef],draft={reviewDigest:review.reviewDigest,language:locale,sections:review.sections.filter(s=>s.contentOwner==='MODEL_DRAFT').map(s=>({id:s.id,body:'Synthetic structural fixture '+s.id,itemKeys:s.id==='I07'?[key]:[],factRefs:['situation'],evidenceRefs:refs}))};
 assert.equal(validateSymbolicReportDraft(review,draft).publicationAllowed,false);
 const wrong=structuredClone(draft);wrong.sections.find(s=>s.id==='I07').itemKeys=[1,2,3,4,5,6].map(n=>'LINE_'+n);assert.throws(()=>validateSymbolicReportDraft(review,wrong),{code:'SYMBOLIC_REPORT_EVIDENCE_ORDER'});
 assert.equal(assertSymbolicPrepaymentSourceCoverage('I_CHING',pack.confirmedProjection,locale).covered,true);
 const forged=structuredClone(pack.confirmedProjection);forged.lines[0].lineValue=7;assert.throws(()=>resolveIChingSpecialUse(forged),{code:'SYMBOLIC_SPECIAL_USE_EVIDENCE_MISMATCH'});
 rows.push({key,locale,sourcePackAndExactSchema:true,evidenceUnchanged:true});
}
console.log(JSON.stringify({status:'PASS',scope:'ONLY_NEW_SPECIAL_USE_RULES',rows,providerCalls:0,checkout:'OFF',publicationAllowed:false}));
