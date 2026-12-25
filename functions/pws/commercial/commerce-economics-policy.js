// Original owner cost/bilingual policy: 2026-10-09; latest seven-price revision: 2026-10-27.
// MYR prices are minor units. Provider caps and bilingual surcharge policy are unchanged.
// Caps cover BOTH languages, defects/recovery and four report follow-ups.
import {BUSINESS_PRODUCTS,BUSINESS_POLICY_VERSION,businessProduct} from './business-commercial-policy-r1.js';
export const COMMERCE_ECONOMICS_VERSION = 'PHIOS-COMMERCE-2026-10-27';
// Owner R3, 2026-12-23. One shared allowance per paid period, never per task.
export const MONTHLY_MEMBERSHIP = Object.freeze({
 productId:'COM-SUBSCRIPTION-MONTHLY',version:'OWNER-MONTHLY-2026-12-23',
 prices:Object.freeze({USD:900,MYR:2900}),periodCapMicroUSD:3000000,
 interval:'month',intervalCount:1,
 included:Object.freeze(['REALITY_NAVIGATION','REALITY_RECONFIGURATION','MEMBER_ASK',
  'AUTHORISED_CONTEXT_REFERENCE','MY_REALITY','ANALYSIS_ACTION_FEEDBACK'])
});
const rows = [
 ['COM-REPORT-BAZI-FULL',8900,4,false,'BZR'],
 ['COM-REPORT-ZIWEI-FULL',8900,3,false,'ZWR'],
 ['COM-REPORT-ASTROLOGY-FULL',8900,3,false,'AST'],
 ['COM-REPORT-PROFILE-FULL',12900,6,true,'PROFILE'],
 ['COM-REPORT-HD-FULL',12900,5,false,'HD'],
 ['COM-REPORT-ECR-FULL',12900,6,false,'ECR'],
 ['COM-REPORT-NUMEROLOGY-FULL',5900,2,false,'NUM'],
 ['COM-REPORT-CROSS-FULL',29900,10,false,'CROSS'],
 ['COM-READING-TAROT-FULL',1900,1,true,'TAROT'],
 ['COM-READING-ICHING-FULL',3900,2,true,'ICHING'],
 ['COM-REPORT-FINANCIAL-FULL',6900,5,true,'FINANCIAL'],
 ['COM-WILL-WRITING',8900,2,true,'WILL'],
 ['COM-REPORT-BUNDLE-2',15900,null,false,null],
 ['COM-REPORT-BUNDLE-3',21900,null,false,null]
];
export const COMMERCE_ECONOMICS = Object.freeze(Object.fromEntries(rows.map(([productId,amountMinor,providerCapUsd,bilingualOnly,methodId]) => [productId,Object.freeze({productId,amountMinor,currency:'MYR',providerCapUsd,bilingualOnly,methodId,bilingualSurchargeMinor:bilingualOnly?0:1000,includedFollowups:4,freeProviderCalls:0,costScope:'REPORT_REPAIR_BILINGUAL_AND_FOUR_FOLLOWUPS'})])));
// Owner revision 2026-12-03. Frozen October rows remain usable by stored orders/plans.
export const CROSS_FULL_ECONOMICS_VERSION='PHIOS-CROSS-RM399-USD20-2026-12-03';
const crossFullCurrent=Object.freeze({...COMMERCE_ECONOMICS['COM-REPORT-CROSS-FULL'],amountMinor:39900,providerCapUsd:20});
export const RETIRED_COMMERCE_PRODUCTS = Object.freeze(['COM-REPORT-BUNDLE-5PLUS','COM-WILL-WRITING']);
const currentEconomics=Object.fromEntries(Object.entries(COMMERCE_ECONOMICS).filter(([id])=>!RETIRED_COMMERCE_PRODUCTS.includes(id)));
const businessEconomics=Object.fromEntries(BUSINESS_PRODUCTS.map(p=>[p.productId,Object.freeze({productId:p.productId,amountMinor:p.prices.MYR,currency:'MYR',currencyPrices:p.prices,providerCapUsd:p.capsMicroUsd.TECHNOLOGY/1000000,technologyCapMicroUsd:p.capsMicroUsd.TECHNOLOGY,infrastructureCapMicroUsd:p.capsMicroUsd.INFRASTRUCTURE,bilingualOnly:false,methodId:p.key,includedFollowups:p.includedFollowups,freeProviderCalls:0,costScope:'BUSINESS_ORDER_OCR_ANALYSIS_REVIEW_FOLLOWUPS',policyVersion:BUSINESS_POLICY_VERSION})]));
export const CURRENT_COMMERCE_ECONOMICS=Object.freeze({...currentEconomics,'COM-REPORT-CROSS-FULL':crossFullCurrent,...businessEconomics});
export const STANDARD_BUNDLE_PRODUCTS = Object.freeze(['COM-REPORT-BAZI-FULL','COM-REPORT-ZIWEI-FULL','COM-REPORT-ASTROLOGY-FULL']);

export const COMMERCE_ECONOMICS_R6_VERSION='PHIOS-COMMERCE-R6-2026-12-03';
export const NUM_FULL_ECONOMICS_VERSION='PHIOS-NUM-USD5-OWNER-2026-12-07';
const numFive=Object.freeze({...COMMERCE_ECONOMICS['COM-REPORT-NUMEROLOGY-FULL'],providerCapUsd:5});
const r6Caps=Object.freeze({'COM-REPORT-BAZI-FULL':5,'COM-REPORT-ZIWEI-FULL':4,'COM-REPORT-ASTROLOGY-FULL':4});
function economicsVersion(row,version){
 const selected=version??(row.productId==='COM-REPORT-CROSS-FULL'?CROSS_FULL_ECONOMICS_VERSION:Object.hasOwn(r6Caps,row.productId)?COMMERCE_ECONOMICS_R6_VERSION:COMMERCE_ECONOMICS_VERSION);
 if(![COMMERCE_ECONOMICS_VERSION,COMMERCE_ECONOMICS_R6_VERSION,CROSS_FULL_ECONOMICS_VERSION,NUM_FULL_ECONOMICS_VERSION].includes(selected))throw Error('REPORT_ECONOMICS_VERSION_INVALID');
 if(selected===COMMERCE_ECONOMICS_R6_VERSION&&!Object.hasOwn(r6Caps,row.productId)||selected===CROSS_FULL_ECONOMICS_VERSION&&row.productId!=='COM-REPORT-CROSS-FULL')throw Error('REPORT_ECONOMICS_VERSION_PRODUCT_MISMATCH');
 if(selected===NUM_FULL_ECONOMICS_VERSION&&row.productId!==numFive.productId)throw Error('REPORT_ECONOMICS_VERSION_PRODUCT_MISMATCH');
 return selected;
}
export function reportEconomicsVersion(reference,{version}={}){if(businessProduct(reference)){if(version!==undefined&&version!==BUSINESS_POLICY_VERSION)throw Error('REPORT_ECONOMICS_VERSION_PRODUCT_MISMATCH');return BUSINESS_POLICY_VERSION;}return economicsVersion(reportEconomics(reference,{version:COMMERCE_ECONOMICS_VERSION}),version);}
export function reportEconomics(reference,{version}={}) {
 if(businessProduct(reference)){reportEconomicsVersion(reference,{version});return businessEconomics[businessProduct(reference).productId];}
 const aliases={BAZI:'BZR',ZIWEI:'ZWR',ASTROLOGY:'AST',NUMEROLOGY:'NUM',HUMAN_DESIGN:'HD'};
 const method=aliases[reference]||reference;
 const row=COMMERCE_ECONOMICS[reference]||Object.values(COMMERCE_ECONOMICS).find(p=>p.methodId===method);
 if(!row||row.providerCapUsd===null)throw Error('REPORT_ECONOMICS_PRODUCT_REQUIRED');
 const selected=economicsVersion(row,version);
 if(selected===NUM_FULL_ECONOMICS_VERSION)return numFive;
 if(selected===CROSS_FULL_ECONOMICS_VERSION)return crossFullCurrent;
 if(selected===COMMERCE_ECONOMICS_R6_VERSION){if(!Object.hasOwn(r6Caps,row.productId))throw Error('REPORT_ECONOMICS_VERSION_PRODUCT_MISMATCH');return Object.freeze({...row,providerCapUsd:r6Caps[row.productId]});}
 return row;
}
export function reportFollowupReserve(reference,options){if(businessProduct(reference)){reportEconomicsVersion(reference,options);return businessProduct(reference).capsMicroUsd.FOLLOWUP/1000000;}const p=reportEconomics(reference,options);const version=reportEconomicsVersion(reference,options);return version===NUM_FULL_ECONOMICS_VERSION?2.079552:version===COMMERCE_ECONOMICS_R6_VERSION?.4:Number((p.providerCapUsd*.1).toFixed(8));}
export function reportGenerationCeiling(reference,options){if(businessProduct(reference)){reportEconomicsVersion(reference,options);const c=businessProduct(reference).capsMicroUsd;return (c.MAIN+c.REVIEW)/1000000;}const p=reportEconomics(reference,options);return Number((p.providerCapUsd-reportFollowupReserve(reference,options)).toFixed(8));}
