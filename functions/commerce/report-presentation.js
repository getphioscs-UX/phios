import {commercialReportsEnabled,requireCommercialReportRelease} from '../report-delivery/report-commercial-admission-r1.js';
import {GLOBAL_PRICING_VERSION,globalSaleAmount} from '../pws/commercial/global-pricing-r1.js';
import {quoteReportPresentation,resolveReportProduct} from '../pws/commercial/report-successor-contract.js';
export function reportContractId(id){const key=(id==='COM-WILL-WRITING'?'WILL-FULL':id.replace('COM-READING-','').replace('COM-REPORT-','')).replaceAll('-','_');return key.startsWith('BUNDLE')?key:key.replace('_FULL','_FULL_REPORT');}
export function isSymbolicReadingProduct(product){return product?.category==='REPORT'&&['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL'].includes(product.productId);}
export function isLanguageReport(product){try{return (product.category==='REPORT'||product.productId==='COM-WILL-WRITING')&&Boolean(resolveReportProduct(reportContractId(product.productId)));}catch{return false;}}
// Reading orders bind saved draw/cast evidence, never a birth Person readiness/job.
export function requiresPersonReportSetup(product){return !isSymbolicReadingProduct(product)&&isLanguageReport(product);}
// Release A does not authorize new report or report-bundle sales. Historical
// orders and their existing delivery/entitlement projections do not call this.
export function requirePublicReleaseReportAdmission(product,env){if(env.STRIPE_ENVIRONMENT==='LIVE'&&product.category==='REPORT'&&!isSymbolicReadingProduct(product)){if(commercialReportsEnabled(env))return requireCommercialReportRelease(env,product.productId,{generation:true});throw Object.assign(Error('REPORT_PUBLICATION_AND_CLOUD_ADMISSION_REQUIRED'),{code:'REPORT_PUBLICATION_AND_CLOUD_ADMISSION_REQUIRED',status:409});}}
const separateUsdSurcharge = new Set([
 'BAZI_FULL_REPORT','ZIWEI_FULL_REPORT','ASTROLOGY_FULL_REPORT',
 'HD_FULL_REPORT','ECR_FULL_REPORT','CROSS_FULL_REPORT'
]);
export function globalReportPresentation(base,currency){
 if(currency!=='USD')return base;
 // The fixed currency table contains base prices, not MYR totals with a language fee.
 // Preserve stored single-language and historical presentations byte for byte.
 const multilingual=base.pricingVersion==='MULTILINGUAL-COMMERCIAL-R1';
 const separate=multilingual||(
  separateUsdSurcharge.has(base.productId)&&base.reportLanguageMode==='BILINGUAL'&&
  base.surchargeAmountMinor===1000&&base.amountMinor===base.baseAmountMinor+1000
 );
 const baseAmountMinor=globalSaleAmount(separate?base.baseAmountMinor:base.amountMinor,currency);
 const surchargeAmountMinor=separate&&base.reportLanguageMode==='BILINGUAL'?300:0;
 return Object.freeze({...base,currency,baseAmountMinor,surchargeAmountMinor,amountMinor:baseAmountMinor+surchargeAmountMinor,
  modifierRule:separate?'GLOBAL_FIXED_BASE_AND_BILINGUAL_SURCHARGE':'GLOBAL_FIXED_TOTAL',
  salesPricingVersion:GLOBAL_PRICING_VERSION,baseMyrPresentation:base});
}
export function commerceReportQuote(product,input,selected=[]){return globalReportPresentation(quoteReportPresentation(reportContractId(product.productId),input,product.productId.includes('BUNDLE')?selected.map(reportContractId):[],product.multilingualPricingVersion),input?.currency||product.currency||'MYR');}
export function orderReportPresentation(order){return JSON.parse(order.context_json||'{}').reportPresentation||null;}
export function validateOrderReportPresentation(product,order){
 const stored=orderReportPresentation(order);
 if(!stored)return null; // Orders predating language selection retain their original contract.
 if(stored.salesPricingVersion!==undefined){
  if(stored.salesPricingVersion!==GLOBAL_PRICING_VERSION||stored.currency!=='USD'||order.currency!=='USD'||!stored.baseMyrPresentation)throw Object.assign(Error('Stored global presentation mismatch.'),{code:'commerce_provider_mismatch',status:422});
  const base=quoteReportPresentation(reportContractId(product.productId),stored.baseMyrPresentation,product.productId.includes('BUNDLE')?JSON.parse(order.selected_products_json).map(reportContractId):[],stored.baseMyrPresentation.pricingVersion,true),quote=globalReportPresentation(base,'USD');
  if(JSON.stringify(quote)!==JSON.stringify(stored)||quote.amountMinor!==order.amount_minor)throw Object.assign(Error('Stored global presentation mismatch.'),{code:'commerce_provider_mismatch',status:422});return stored;
 }
 // Pricing versions come only from the persisted server order, never checkout input.
 const quote=quoteReportPresentation(reportContractId(product.productId),stored,product.productId.includes('BUNDLE')?JSON.parse(order.selected_products_json).map(reportContractId):[],stored.pricingVersion,true);
 if(JSON.stringify(quote)!==JSON.stringify(stored)||quote.amountMinor!==order.amount_minor||(order.currency||'MYR')!=='MYR')throw Object.assign(new Error('Stored presentation mismatch.'),{code:'commerce_provider_mismatch',status:422});
 return quote;
}
