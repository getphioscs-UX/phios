import {MONTHLY_MEMBERSHIP} from './commerce-economics-policy.js';
import {validateOrderReportPresentation} from '../../commerce/report-presentation.js';
import academyCatalog from '../../../content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json';
import {commerceStripeProduct} from '../../commerce/commerce-environment.js';
import {BUSINESS_PRODUCTS,BUSINESS_POLICY_VERSION} from './business-commercial-policy-r1.js';
import {GLOBAL_PRICING_VERSION,productSalesPrices} from './global-pricing-r1.js';
import {continuityRefillProduct} from '../../personal-reading/continuity/continuity-commercial-authority.js';
// Additive COM-STRIPE-R1 registry under the existing PWS commercial authority.
import {CROSS_FULL_ECONOMICS_VERSION} from './commerce-economics-policy.js';
import { resolveReportProduct, eligibleReportIds } from './report-successor-contract.js';
export const STRIPE_QA_ACCOUNT = 'acct_1UFr0TBEKXJyHMkK';
export const COMMERCE_STRIPE_VERSION = 'COM-STRIPE-R1';
const rows = [
  {
    "productId": "COM-SERVICE-NATURAL-HEALER",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10000,
    "qaProductId": "prod_VHPtICmRyTxUTJ",
    "qaPriceId": "price_1UGr3rBEKXJyHMkKycFy3VrE",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SERVICE NATURAL HEALER",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "durationMinutes": 60,
    "initialModality": "UNDECIDED"
  },
  {
    "productId": "COM-SERVICE-CASH-FLOW-GAME",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10000,
    "qaProductId": "prod_VHPtAg35IB3oWs",
    "qaPriceId": "price_1UGr3pBEKXJyHMkKgcRniO8X",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SERVICE CASH FLOW GAME",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "durationMinutes": 120
  },
  {
    "productId": "COM-SERVICE-FINANCIAL-CONSULTATION",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10000,
    "qaProductId": "prod_VHPtGMdqOKxW8w",
    "qaPriceId": "price_1UGr3nBEKXJyHMkK8TlT1TOe",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SERVICE FINANCIAL CONSULTATION",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "durationMinutes": 60
  },
  {
    "productId": "COM-SUBSCRIPTION-MONTHLY",
    "category": "MEMBERSHIP",
    "billingType": "RECURRING",
    "currency": "MYR",
    "amountMinor": MONTHLY_MEMBERSHIP.prices.MYR,
    "qaProductId": "prod_VHPt9J27xVQl7q",
    "qaPriceId": "price_1UpflmBEKXJyHMkK8b14voI5",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SUBSCRIPTION MONTHLY",
    "entitlementPolicy": "PHIOS_MEMBERSHIP",
    "fulfillmentType": "SUBSCRIPTION_ACCESS"
  },
  {
    "productId": "COM-WILL-WRITING",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VHPt6JmDxsSc70",
    "qaPriceId": "price_1UGr3jBEKXJyHMkKCulLqIpr",
    "liveProductId": "prod_VPJ4qpBONlSBhY",
    "livePriceId": "price_1UOUSdB2F823WiPtponKg92q",
    "active": true,
    "title": "WILL WRITING",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": true
  },
  {
    "productId": "COM-REPORT-FINANCIAL-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 15900,
    "qaProductId": "prod_VHPtDLeg1UajcN",
    "qaPriceId": "price_1UGr3gBEKXJyHMkKAmHkIrmz",
    "liveProductId": "prod_VPJ4q0LXYLPP8r",
    "livePriceId": "price_1UOUSMB2F823WiPtpl7bImdp",
    "active": true,
    "title": "REPORT FINANCIAL FULL",
    "entitlementPolicy": "REPORT_FINANCIAL_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "professionalReviewRequired": true,
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09",
    "bilingualOnly": true
  },
  {
    "productId": "COM-REPORT-BUNDLE-5PLUS",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 15900,
    "qaProductId": "prod_VHPtWWpUFzts4C",
    "qaPriceId": "price_1UGr3eBEKXJyHMkKRDancawo",
    "liveProductId": null,
    "livePriceId": null,
    "active": false,
    "title": "REPORT BUNDLE 5PLUS",
    "entitlementPolicy": "SELECTED_STANDARD_REPORTS",
    "fulfillmentType": "REPORT_ACCESS",
    "retired": true,
    "retiredReason": "OWNER_REMOVED_PRODUCT_2026_10_09"
  },
  {
    "productId": "COM-REPORT-BUNDLE-3",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 21900,
    "qaProductId": "prod_VHPtwqHj0F4P7C",
    "qaPriceId": "price_1UOUJmBEKXJyHMkKCjj6kfv9",
    "liveProductId": "prod_VPJ4zopAwg8TIz",
    "livePriceId": "price_1UOUSYB2F823WiPt00lgUYPL",
    "active": true,
    "title": "REPORT BUNDLE 3",
    "entitlementPolicy": "SELECTED_STANDARD_REPORTS",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-BUNDLE-2",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 15900,
    "qaProductId": "prod_VHPttr1bpn1AU8",
    "qaPriceId": "price_1UOUJbBEKXJyHMkKA66OOmYq",
    "liveProductId": "prod_VPJ4cDdK0u8XbH",
    "livePriceId": "price_1UOUSSB2F823WiPtCeqAQJmy",
    "active": true,
    "title": "REPORT BUNDLE 2",
    "entitlementPolicy": "SELECTED_STANDARD_REPORTS",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-ECR-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 12900,
    "qaProductId": "prod_VHPtFV3gJ4MbA2",
    "qaPriceId": "price_1UOUJ9BEKXJyHMkKopYqtbsW",
    "liveProductId": "prod_VPJ4fhloElFHAM",
    "livePriceId": "price_1UOUS5B2F823WiPtRGukHzi2",
    "active": true,
    "title": "REPORT ECR FULL",
    "entitlementPolicy": "REPORT_ECR_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09",
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-CROSS-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 29900,
    "qaProductId": "prod_VHPtFwBBbFdgNN",
    "qaPriceId": "price_1UGr3WBEKXJyHMkKMzKNaaEm",
    "liveProductId": "prod_VPJ4aV0LP68Jxa",
    "livePriceId": "price_1UOUSGB2F823WiPtatkNT3Xh",
    "active": true,
    "title": "REPORT CROSS FULL",
    "entitlementPolicy": "REPORT_CROSS_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09",
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-HD-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 12900,
    "qaProductId": "prod_VHPtAElGHLi3gh",
    "qaPriceId": "price_1UGr3UBEKXJyHMkK4u9lYF0A",
    "liveProductId": "prod_VPJ4q1daQnfUdD",
    "livePriceId": "price_1UOURzB2F823WiPtK7YBt90R",
    "active": true,
    "title": "REPORT HD FULL",
    "entitlementPolicy": "REPORT_HD_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09",
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-PROFILE-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 12900,
    "qaProductId": "prod_VHPtnVjpP4CUMG",
    "qaPriceId": "price_1UOUIsBEKXJyHMkKwgSWeO8u",
    "liveProductId": "prod_VPJ4Jt88AxeieE",
    "livePriceId": "price_1UOURtB2F823WiPt4Efx01Vy",
    "active": true,
    "title": "REPORT PROFILE FULL",
    "entitlementPolicy": "REPORT_PROFILE_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09",
    "bilingualOnly": true
  },
  {
    "productId": "COM-REPORT-NUMEROLOGY-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 5900,
    "qaProductId": "prod_VHPtzvhrG3VnuD",
    "qaPriceId": "price_1UGr3PBEKXJyHMkKH6EsZNQy",
    "liveProductId": "prod_VPJ4jMMlGcq5nb",
    "livePriceId": "price_1UOUSBB2F823WiPt2hxQlc7l",
    "active": true,
    "title": "REPORT NUMEROLOGY FULL",
    "entitlementPolicy": "REPORT_NUMEROLOGY_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-ASTROLOGY-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VHPtQk6R2hKboU",
    "qaPriceId": "price_1UOUIgBEKXJyHMkK3JXmPBjG",
    "liveProductId": "prod_VPJ3cSe7zTXqRT",
    "livePriceId": "price_1UOURoB2F823WiPtDKdldx8B",
    "active": true,
    "title": "REPORT ASTROLOGY FULL",
    "entitlementPolicy": "REPORT_ASTROLOGY_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-ZIWEI-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VHPt5VvsD8UtOj",
    "qaPriceId": "price_1UOUIQBEKXJyHMkKlkoLy31M",
    "liveProductId": "prod_VPJ30ITqmTtOzH",
    "livePriceId": "price_1UOURiB2F823WiPtG9lGf6ze",
    "active": true,
    "title": "REPORT ZIWEI FULL",
    "entitlementPolicy": "REPORT_ZIWEI_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": false
  },
  {
    "productId": "COM-REPORT-BAZI-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VHPthmjwXsFaSG",
    "qaPriceId": "price_1UOUHhBEKXJyHMkKSC3iujbJ",
    "liveProductId": "prod_VPJ3GTLLyGFf4r",
    "livePriceId": "price_1UOURFB2F823WiPtFaRs305S",
    "active": true,
    "title": "REPORT BAZI FULL",
    "entitlementPolicy": "REPORT_BAZI_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "pricingVersion": "PHIOS-COMMERCE-2026-10-27",
    "qaPriceRebindRequired": true,
    "bilingualOnly": false
  },
  {
    "productId": "COM-BOOK-07",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 5900,
    "qaProductId": "prod_VGP1BLTCYDrb91",
    "qaPriceId": "price_1UFsDJBEKXJyHMkKSjpjX9cy",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book VII · Reality Navigation",
    "entitlementPolicy": "BOOK_07_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-06",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 5900,
    "qaProductId": "prod_VGP0cERwXu94fE",
    "qaPriceId": "price_1UFsCmBEKXJyHMkKf8oIIZOw",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book VI · Reality Observation",
    "entitlementPolicy": "BOOK_06_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-05",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10900,
    "qaProductId": "prod_VGP0CeBp5eJPAD",
    "qaPriceId": "price_1UFsCEBEKXJyHMkKuRZ9kLcl",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book V · Reality Differentiation",
    "entitlementPolicy": "BOOK_05_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-04",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGOzuWuFgFxjZB",
    "qaPriceId": "price_1UFsBBBEKXJyHMkKA5xMRsFa",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book IV · Reality Expansion",
    "entitlementPolicy": "BOOK_04_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-03",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGOnfMW59B4xyJ",
    "qaPriceId": "price_1UFrzXBEKXJyHMkKjL6kjuFT",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book III · Reality Continuity",
    "entitlementPolicy": "BOOK_03_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-02",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGOm5pFpxQlAqG",
    "qaPriceId": "price_1UFryrBEKXJyHMkKyqtxoNgm",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book II · Reality Runtime",
    "entitlementPolicy": "BOOK_02_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-01",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGNrkqQT5jOa8O",
    "qaPriceId": "price_1UFr6EBEKXJyHMkKNFEDlDg5",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book I · Reality Formation",
    "entitlementPolicy": "BOOK_01_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-READING-TAROT-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 1900,
    "qaProductId": "prod_VPIynToecofMgI",
    "qaPriceId": "price_1UOUMKBEKXJyHMkKQV8dp1XI",
    "liveProductId": "prod_VPJ4giIEyqQNex",
    "livePriceId": "price_1UOUSjB2F823WiPtXqfaEJzI",
    "active": true,
    "title": "Tarot Full Reading",
    "entitlementPolicy": "TAROT_FULL_READING",
    "fulfillmentType": "REPORT_ACCESS",
    "bilingualOnly": true,
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09"
  },
  {
    "productId": "COM-READING-ICHING-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VPIy59BN4qfDlL",
    "qaPriceId": "price_1UOUMPBEKXJyHMkKLuJ7Y8p7",
    "liveProductId": "prod_VPJ48RwrcxQ47Z",
    "livePriceId": "price_1UOUSpB2F823WiPt5BqiZDsC",
    "active": true,
    "title": "I Ching Full Reading",
    "entitlementPolicy": "ICHING_FULL_READING",
    "fulfillmentType": "REPORT_ACCESS",
    "bilingualOnly": true,
    "pricingVersion": "PHIOS-COMMERCE-2026-10-09"
  }
];
// Product and entitlement IDs identify a work, never its mutable volume number.
// Keep the seven-volume purchase IDs and private-source bindings intact.
const bookPublication = {
  'COM-BOOK-01': [1, 'Reality Formation', '世界如何形成', 'BOOK_01_FULL_ACCESS'],
  'COM-BOOK-02': [2, 'Reality Runtime', '世界如何运行', 'BOOK_02_FULL_ACCESS'],
  'COM-BOOK-03': [3, 'Reality Continuity', '世界如何维持', 'BOOK_03_FULL_ACCESS'],
  'COM-BOOK-04': [4, 'Reality Expansion', '世界如何扩展', 'BOOK_04_FULL_ACCESS'],
  'COM-BOOK-05': [5, 'Reality Differentiation', '世界如何分化', 'BOOK_05_FULL_ACCESS'],
  'COM-BOOK-CONFIGURATION': [6, 'Reality Reconfiguration', '世界如何重组', 'BOOK_CONFIGURATION_FULL_ACCESS'],
  'COM-BOOK-06': [7, 'Reality Observation', '世界如何被观察', 'BOOK_06_FULL_ACCESS'],
  'COM-BOOK-07': [8, 'Reality Navigation', '世界将如何继续', 'BOOK_07_FULL_ACCESS']
};
rows.push({productId:'COM-BOOK-CONFIGURATION',category:'BOOK',billingType:'ONE_TIME',currency:'MYR',amountMinor:10900,
  qaProductId:'prod_VHXHiFJUW2FBEX',qaPriceId:'price_1UGyClBEKXJyHMkKLUjUaBMH',liveProductId:null,livePriceId:null,
  active:true,title:'PHI OS Book VI · Reality Reconfiguration',entitlementPolicy:'BOOK_CONFIGURATION_FULL_ACCESS',fulfillmentType:'DIGITAL_ACCESS'});
const roman=['I','II','III','IV','V','VI','VII','VIII'];
for(const row of rows){const b=bookPublication[row.productId];if(!b)continue;
  Object.assign(row,{publicationBookCode:`BOOK-${b[0]}`,publicationVolume:b[0],workId:b[1].toLowerCase().replaceAll(' ','-'),
    title:`PHI OS Book ${roman[b[0]-1]} · ${b[1]}`,titleZh:`PHI OS 第${b[0]}册 · ${b[2]}`});
  if(row.productId==='COM-BOOK-CONFIGURATION')row.workId='reality-configuration';
  if(row.entitlementPolicy!==b[3])throw new Error('BOOK_ENTITLEMENT_IDENTITY_DRIFT');
  if (b[0] === 8) Object.assign(row, {active:false, productionSaleAllowed:false, publicationStatus:'PUBLICATION_NOT_OFFERED', contentStatus:'PRIVATE_DOCTRINE_IN_DEVELOPMENT'});
}
// Owner decision 2026-10-21: I–IV are sold per language, full private PDF.
// Existing work-only IDs remain historical order identities, never bilingual grants.
for(const base of [...rows].filter(p=>/^COM-BOOK-0[1-4]$/.test(p.productId))){
  Object.assign(base,{catalogVisible:false,checkoutBlockedReason:'BOOK_LANGUAGE_VERSION_REQUIRED'});
  for(const [suffix,language,label]of [['ZH','zh-Hans','中文'],['EN','en','English']])rows.push({...base,
    productId:base.productId+'-'+suffix,language,baseProductId:base.productId,catalogVisible:true,
    title:base.title+' · '+label+' PDF',titleZh:base.titleZh+' · '+label+' PDF',amountMinor:8900,
    entitlementPolicy:`BOOK_${String(base.publicationVolume).padStart(2,'0')}_${suffix}_PDF`,
    fulfillmentType:'WATERMARKED_PDF',deliveryFormat:'FULL_PDF_DOWNLOAD',webReaderRequired:false,
    qaPriceId:null,checkoutBlockedReason:null,requiresBookPdfReadiness:true,pricingVersion:'BOOK-PDF-PER-LANGUAGE-RM89-2026-10-21'});
}
const previousFinancialProduct=Object.freeze({...rows.find(p=>p.productId==='COM-REPORT-FINANCIAL-FULL')});
Object.assign(rows.find(p=>p.productId==='COM-REPORT-FINANCIAL-FULL'),{amountMinor:6900,title:'Personal & Household Financial Preparation Report · Bilingual',titleZh:'个人与家庭财务准备报告 · 双语',pricingVersion:'FINANCE-RM69-2026-10-20',publicationVersion:'FINANCE_BILINGUAL_MERGED_22_CANDIDATE',professionalReviewRequired:false,qaPriceId:null,livePriceId:null,checkoutBlockedReason:'FINANCE_RM69_PRICE_AND_DELIVERY_BINDING_REQUIRED'});
// Read-only PHI OS live-account identity verified 2026-10-25; no activation flags changed.
Object.assign(rows.find(p=>p.productId==='COM-SUBSCRIPTION-MONTHLY'),{liveProductId:'prod_VUHoL62yNPfzV3',livePriceId:'price_1UTJEhB2F823WiPtompiBRH9'});
// R1.2 explicit future-sales successor; rows/Stripe IDs remain for historical orders.
Object.assign(rows.find(p=>p.productId==='COM-REPORT-PROFILE-FULL'),{catalogVisible:false,checkoutBlockedReason:'PERSONAL_EVIDENCE_MEMBERSHIP_NOT_STANDALONE',commercialState:'LEGACY_HISTORY_ONLY'});
for(const p of rows.filter(p=>['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL'].includes(p.productId)))Object.assign(p,{bilingualOnly:false,languageIndependentPurchase:true,checkoutBlockedReason:'SYMBOLIC_PAID_LLM_REVIEW_REQUIRED',pricingVersion:'PERSONAL-EVIDENCE-READING-R1.2'});
// Owner explicitly confirmed these Sandbox IDs on Oct27. This is approval to
// bind, not a provider readback: every use still verifies the actual QA Price.
const ownerConfirmedQaPrices=new Set(['price_1UOUHhBEKXJyHMkKSC3iujbJ','price_1UOUIQBEKXJyHMkKlkoLy31M','price_1UOUIgBEKXJyHMkK3JXmPBjG','price_1UGr3PBEKXJyHMkKH6EsZNQy','price_1UOUJmBEKXJyHMkKCjj6kfv9','price_1UOUJbBEKXJyHMkKA66OOmYq','price_1UGr3jBEKXJyHMkKCulLqIpr']);
for(const row of rows.filter(p=>p.qaPriceRebindRequired&&ownerConfirmedQaPrices.has(p.qaPriceId)))Object.assign(row,{qaPriceRebindRequired:false,qaPriceVerificationRequired:true,qaBindingApproval:'OWNER_CONFIRMED_2026_10_27'});
// Financial also needs its independent publication/delivery gate; retain it.
Object.assign(rows.find(p=>p.productId==='COM-REPORT-FINANCIAL-FULL'),{qaPriceId:'price_1UGr3gBEKXJyHMkKAmHkIrmz',qaPriceVerificationRequired:true,qaBindingApproval:'OWNER_CONFIRMED_2026_10_27_DELIVERY_GATE_RETAINED',liveProductId:'prod_VPJ4q0LXYLPP8r',livePriceId:'price_1UOUSMB2F823WiPtpl7bImdp',livePriceVerificationRequired:true,financialPriceReadVerification:'STRIPE_QA_AND_LIVE_MYR6900_ONE_TIME_2026_12_16',checkoutBlockedReason:'FINANCE_RM69_DELIVERY_ADMISSION_REQUIRED'});
// Owner amount revision; retain both old environment prices for persisted orders.
const previousCrossProduct=Object.freeze({...rows.find(p=>p.productId==='COM-REPORT-CROSS-FULL')});
Object.assign(rows.find(p=>p.productId==='COM-REPORT-CROSS-FULL'),{amountMinor:39900,pricingVersion:CROSS_FULL_ECONOMICS_VERSION,qaPriceId:'price_1UGr3WBEKXJyHMkKMzKNaaEm',livePriceId:'price_1UOUSGB2F823WiPtatkNT3Xh',qaPriceVerificationRequired:true,livePriceVerificationRequired:true,qaBindingApproval:'OWNER_CONFIRMED_AND_PRICE_READ_VERIFIED_2026_12_03',checkoutBlockedReason:null});
Object.assign(rows.find(p=>p.productId==='COM-WILL-WRITING'),{catalogVisible:false,checkoutBlockedReason:'COMMERCE_PRODUCT_RETIRED'});
// Owner-supplied IDs read back from existing Live Stripe, 2026-12-16.
// Catalog visibility and sale remain closed until private media and language admission.
rows.push(...[
  {
    "productId": "COM-ACADEMY-CROSS-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 6900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobaGMz4sYOlBA",
    "livePriceId": "price_1UmyNkB2F823WiPtFghqfeMF",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Cross-Perspective Reading",
    "entitlementPolicy": "ACADEMY_CROSS_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-CROSS-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-ICHING-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 2900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobY2fg1ffeknQ",
    "livePriceId": "price_1UmyLgB2F823WiPt6dYv3S6v",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Basic I Ching Reading",
    "entitlementPolicy": "ACADEMY_ICHING_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-ICHING-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-TAROT-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 2900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobWiz0WwbDlfT",
    "livePriceId": "price_1UmyJQB2F823WiPtbAWTNLC2",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Basic Tarot Reading",
    "entitlementPolicy": "ACADEMY_TAROT_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-TAROT-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-ECR-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 4900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobUS6wMVv2Hh1",
    "livePriceId": "price_1UmyH9B2F823WiPtQDkxDT9j",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — PHI Configuration Reading",
    "entitlementPolicy": "ACADEMY_ECR_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-ECR-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-HD-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 4900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobO7A4dFXXOpw",
    "livePriceId": "price_1UmyC6B2F823WiPtyobvHe8p",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Human Design Chart Reading",
    "entitlementPolicy": "ACADEMY_HD_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-HD-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-NUM-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 2900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobM8adMYMsRDr",
    "livePriceId": "price_1Umy9KB2F823WiPtnLEoY9Fq",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Numerology Calculation & Reading",
    "entitlementPolicy": "ACADEMY_NUM_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-NUM-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-ZWR-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 4900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobJt01VNqT2ix",
    "livePriceId": "price_1Umy6dB2F823WiPtRubws0KF",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Zi Wei Dou Shu Chart Reading",
    "entitlementPolicy": "ACADEMY_ZWR_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-ZWR-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-BZR-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 4900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_VobFVwd5wEiXww",
    "livePriceId": "price_1Umy2xB2F823WiPtkwe2uJwo",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Bazi Chart Reading",
    "entitlementPolicy": "ACADEMY_BZR_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-BZR-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  },
  {
    "productId": "COM-ACADEMY-AST-BASIC",
    "category": "ACADEMY",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 4900,
    "qaProductId": null,
    "qaPriceId": null,
    "liveProductId": "prod_Vob9XqXKtHPU1c",
    "livePriceId": "price_1UmxxKB2F823WiPt0NdZcEsv",
    "active": true,
    "catalogVisible": false,
    "title": "PHI OS Academy — Astrology Chart Reading",
    "entitlementPolicy": "ACADEMY_AST_BASIC_VIDEO",
    "fulfillmentType": "PRIVATE_VIDEO_ACCESS",
    "courseId": "AC-AST-BASIC",
    "checkoutBlockedReason": "ACADEMY_VIDEO_RELEASE_REQUIRED",
    "qaPriceRebindRequired": true,
    "livePriceVerificationRequired": true
  }
]);
// One logical product per tier; currencies never create separate entitlements.
// No external Price has been verified, and no document/Provider release is admitted.
rows.push(...BUSINESS_PRODUCTS.map(p=>({productId:p.productId,category:'BUSINESS_ANALYSIS',billingType:'ONE_TIME',currency:'MYR',amountMinor:p.prices.MYR,currencyPrices:p.prices,qaProductId:null,qaPriceId:null,liveProductId:null,livePriceId:null,active:true,catalogVisible:false,title:p.key.replaceAll('_',' '),entitlementPolicy:p.key,fulfillmentType:'PRIVATE_BUSINESS_ANALYSIS',businessPolicyVersion:BUSINESS_POLICY_VERSION,includedFollowups:p.includedFollowups,checkoutBlockedReason:'BUSINESS_DOCUMENT_PROVIDER_AND_DELIVERY_ADMISSION_REQUIRED'})));
// Read from the existing Live account, 2026-12-16. Price existence is NOT sale
// permission: course video/rights and Business processing/delivery gates remain.
for(const [id,liveProductId,livePriceId] of [["COM-BUSINESS-SNAPSHOT","prod_VosiUTVEwX4qJb","price_1UnEx9B2F823WiPtxDIsvmSX"],["COM-BUSINESS-INTELLIGENCE","prod_Vost1VRZ16CLNt","price_1UnF89B2F823WiPtDkQvjHtd"],["COM-BUSINESS-STRATEGIC-REVIEW","prod_Vorysj9tsPAbkF","price_1UnEE7B2F823WiPth4iqYghq"]])Object.assign(rows.find(p=>p.productId===id),{liveProductId,livePriceId});
// Exact existing Stripe objects observed read-only; product readiness and Live allowlist remain independent.
for(const [id,liveProductId,livePriceId] of [["COM-SERVICE-NATURAL-HEALER","prod_VUXkk1ytXyTT4U","price_1UTYehB2F823WiPttQXKtgBk"],["COM-SERVICE-CASH-FLOW-GAME","prod_VUXk5upVXUkuoE","price_1UTYegB2F823WiPtaz3eVKzO"],["COM-SERVICE-FINANCIAL-CONSULTATION","prod_VUXk4TXHxtAqn4","price_1UTYeeB2F823WiPtAAwbuEu2"]])Object.assign(rows.find(p=>p.productId===id),{liveProductId,livePriceId});
Object.assign(rows.find(p=>p.productId==='COM-SUBSCRIPTION-MONTHLY'),{currencyPriceBindings:Object.freeze({QA:Object.freeze({USD:Object.freeze({environment:'QA',currency:'USD',stripeProductId:'prod_VHPt9J27xVQl7q',priceId:'price_1UpflfBEKXJyHMkKhK4fGDMh',amountMinor:900,billingType:'RECURRING',interval:'month',intervalCount:1,verified:true,evidenceRef:'R3_QA_MONTHLY_PAID_20261223'})})})});
for(const [id,stripeProductId,priceId,amountMinor] of [['COM-ACADEMY-ICHING-BASIC','prod_VobY2fg1ffeknQ','price_1UnEHmB2F823WiPtEfoQPlxP',900],['COM-ACADEMY-CROSS-BASIC','prod_VobaGMz4sYOlBA','price_1UnEG3B2F823WiPtbOlU4pCn',1900],['COM-BUSINESS-SNAPSHOT','prod_VosiUTVEwX4qJb','price_1UnExdB2F823WiPtzHHEDpK1',3900]])Object.assign(rows.find(p=>p.productId===id),{currencyPriceBindings:Object.freeze({LIVE:Object.freeze({USD:Object.freeze({environment:'LIVE',currency:'USD',stripeProductId,priceId,amountMinor,billingType:'ONE_TIME',verified:true,evidenceRef:'STRIPE_READONLY_GLOBAL_PRICING_20261216'})})})});
// Owner Multilingual Commercial Entitlement R1; bilingual delivery must pass its own admission.
for(const [id,stripeProductId,priceId,amountMinor] of [['COM-REPORT-FINANCIAL-FULL','prod_VPJ4q0LXYLPP8r','price_1UnGwWB2F823WiPt6bx0PSeh',1900],['COM-READING-TAROT-FULL','prod_VPJ4giIEyqQNex','price_1UnFc4B2F823WiPtsA4IFk6D',500],['COM-READING-ICHING-FULL','prod_VPJ48RwrcxQ47Z','price_1UnFbcB2F823WiPtcAUMp4Zl',1500]]){
 const p=rows.find(p=>p.productId===id);Object.assign(p,{bilingualOnly:false,multilingualPricingVersion:'MULTILINGUAL-COMMERCIAL-R1',bilingualDeliveryReady:false,currencyPriceBindings:Object.freeze({...p.currencyPriceBindings,LIVE:Object.freeze({USD:Object.freeze({environment:'LIVE',currency:'USD',stripeProductId,priceId,amountMinor,billingType:'ONE_TIME',verified:true,evidenceRef:'MULTILINGUAL_STRIPE_READONLY_20261216'})})})});
}
// Exact optional-language metadata10 MYR/3 USD read back on these existing Report products.
for(const id of ['COM-REPORT-NUMEROLOGY-FULL','COM-REPORT-BUNDLE-2','COM-REPORT-BUNDLE-3'])Object.assign(rows.find(p=>p.productId===id),{multilingualPricingVersion:'MULTILINGUAL-COMMERCIAL-R1'});
// Fresh complete-catalogue readback; missing/ambiguous or wrong billing-type Prices are excluded.
for(const [id,parent,myrPrice,usdPrice,amountMinor,billingType] of [["COM-SERVICE-NATURAL-HEALER","prod_VUXkk1ytXyTT4U","price_1UTYehB2F823WiPttQXKtgBk","price_1UnEfyB2F823WiPtSVPqs4ks",3500,"ONE_TIME"],["COM-SERVICE-FINANCIAL-CONSULTATION","prod_VUXk4TXHxtAqn4","price_1UTYeeB2F823WiPtAAwbuEu2","price_1UnEgfB2F823WiPtM4vh0Cjh",3500,"ONE_TIME"],["COM-SUBSCRIPTION-MONTHLY","prod_VUHoL62yNPfzV3","price_1UTJEhB2F823WiPtompiBRH9","price_1UnFb5B2F823WiPtjCHbvv1y",MONTHLY_MEMBERSHIP.prices.USD,"RECURRING"],["COM-REPORT-FINANCIAL-FULL","prod_VPJ4q0LXYLPP8r","price_1UOUSMB2F823WiPtpl7bImdp","price_1UnGwWB2F823WiPt6bx0PSeh",1900,"ONE_TIME"],["COM-REPORT-BUNDLE-3","prod_VPJ4zopAwg8TIz","price_1UOUSYB2F823WiPt00lgUYPL","price_1UnFclB2F823WiPttlsRm76W",5900,"ONE_TIME"],["COM-REPORT-CROSS-FULL","prod_VPJ4aV0LP68Jxa","price_1UOUSGB2F823WiPtatkNT3Xh","price_1UnH09B2F823WiPtBeakEiDy",10900,"ONE_TIME"],["COM-REPORT-NUMEROLOGY-FULL","prod_VPJ4jMMlGcq5nb","price_1UOUSBB2F823WiPt2hxQlc7l","price_1UnH1EB2F823WiPt8A0qBj0O",1900,"ONE_TIME"],["COM-READING-TAROT-FULL","prod_VPJ4giIEyqQNex","price_1UOUSjB2F823WiPtXqfaEJzI","price_1UnFc4B2F823WiPtsA4IFk6D",500,"ONE_TIME"],["COM-READING-ICHING-FULL","prod_VPJ48RwrcxQ47Z","price_1UOUSpB2F823WiPt5BqiZDsC","price_1UnFbcB2F823WiPtcAUMp4Zl",1500,"ONE_TIME"],["COM-BUSINESS-SNAPSHOT","prod_VosiUTVEwX4qJb","price_1UnEx9B2F823WiPtxDIsvmSX","price_1UnExdB2F823WiPtzHHEDpK1",3900,"ONE_TIME"]]) {
 const p=rows.find(p=>p.productId===id);if(p.liveProductId&&p.liveProductId!==parent)throw Error('GLOBAL_PRODUCT_PARENT_CONFLICT');if(!p.liveProductId)p.liveProductId=parent;if(!p.livePriceId)p.livePriceId=myrPrice;
 p.currencyPriceBindings=Object.freeze({...p.currencyPriceBindings,LIVE:Object.freeze({USD:Object.freeze({environment:'LIVE',currency:'USD',stripeProductId:parent,priceId:usdPrice,amountMinor,billingType,...(billingType==='RECURRING'?{interval:'month',intervalCount:1}:{}),verified:true,evidenceRef:id===MONTHLY_MEMBERSHIP.productId?'R3_MONTHLY_TARGETED_GET_20261223':'GLOBAL_MULTILINGUAL_COMPLETE_CATALOGUE_READBACK_20261216'})})});
}
// R3 · read-only PHI OS catalogue receipt, 2026-12-22. No change to sale selection.
for(const [id,parent,priceId,amountMinor] of [
 ["COM-REPORT-BUNDLE-2","prod_VPJ4cDdK0u8XbH","price_1UnGfGB2F823WiPtaB68E8Rz",3900],
 ["COM-REPORT-ECR-FULL","prod_VPJ4fhloElFHAM","price_1UnH4JB2F823WiPt0rYuxHxH",3500],
 ["COM-REPORT-HD-FULL","prod_VPJ4q1daQnfUdD","price_1UnH54B2F823WiPtbY0VbF7E",3500],
 ["COM-REPORT-ASTROLOGY-FULL","prod_VPJ3cSe7zTXqRT","price_1UnH5sB2F823WiPtgp5YTnvl",2900],
 ["COM-REPORT-ZIWEI-FULL","prod_VPJ30ITqmTtOzH","price_1UnH6ZB2F823WiPtZPm73zsY",2900],
 ["COM-REPORT-BAZI-FULL","prod_VPJ3GTLLyGFf4r","price_1UnH7NB2F823WiPt539bzS65",2900],
 ["COM-BUSINESS-INTELLIGENCE","prod_Vost1VRZ16CLNt","price_1UnF8TB2F823WiPtxbe1Igan",7900],
 ["COM-BUSINESS-STRATEGIC-REVIEW","prod_Vorysj9tsPAbkF","price_1UnF6qB2F823WiPtkrTI6cUO",15900]
]){
 const p=rows.find(row=>row.productId===id);
 if(p.liveProductId!==parent||p.currencyPriceBindings?.LIVE?.USD||p.billingType!=='ONE_TIME'||productSalesPrices(p).USD!==amountMinor)throw Error('R3_USD_BINDING_CONFLICT');
 const usd=Object.freeze({environment:'LIVE',currency:'USD',stripeProductId:parent,priceId,amountMinor,billingType:p.billingType,verified:true,evidenceRef:'R3_CATALOGUE_READBACK_20261222'});
 p.currencyPriceBindings=Object.freeze({...p.currencyPriceBindings,LIVE:Object.freeze({...p.currencyPriceBindings?.LIVE,USD:usd})});
}
// Public course descriptions/prices do not enable private-video checkout.
for(const p of rows.filter(p=>p.category==='ACADEMY')){const course=academyCatalog.items.find(c=>c.id===p.courseId);if(!course)throw Error('ACADEMY_CANONICAL_COURSE_MISSING');Object.assign(p,{catalogVisible:true,title:course.titleEn,titleZh:course.titleZh});}
// Exact existing QA Financial product; USD19 Price created once after absence readback. No delivery admission.
{const p=rows.find(p=>p.productId==='COM-REPORT-FINANCIAL-FULL');p.currencyPriceBindings=Object.freeze({...p.currencyPriceBindings,QA:Object.freeze({USD:Object.freeze({environment:'QA',currency:'USD',stripeProductId:'prod_VHPtDLeg1UajcN',priceId:'price_1UnIfiBEKXJyHMkKFnic8PlY',amountMinor:1900,billingType:'ONE_TIME',verified:true,evidenceRef:'FINANCIAL_QA_USD19_PRICE_20261216'})})});}
// One SKU per language. I-IV retain the original internal order IDs and QA flow.
for(const [volume,suffix,parent,usd,myr,usdAmount,myrAmount] of [
 [1,"EN","prod_VUHoX7gwt8gwOM","price_1UnFWkB2F823WiPtneafeduH","price_1UTJF3B2F823WiPtsfx13AVq",2900,8900],
 [1,"ZH","prod_VUHo5EWD1ZkBqx","price_1UnEryB2F823WiPt8z4snYtn","price_1UTJF5B2F823WiPtRebO9WGB",2900,8900],
 [2,"EN","prod_VUHoIJ3oTg2lRc","price_1UnEm4B2F823WiPtXiWEJhiC","price_1UTJF8B2F823WiPtVYasnfVn",2900,8900],
 [2,"ZH","prod_VUHowXFx4lzN3k","price_1UnEleB2F823WiPtUl9FekWd","price_1UTJFAB2F823WiPtC9BLLxZB",2900,8900],
 [3,"EN","prod_VUHomGg0vNLgDs","price_1UnElFB2F823WiPtk7Tq6Qp2","price_1UTJFCB2F823WiPtzjpmuIir",2900,8900],
 [3,"ZH","prod_VUHoZNzv919Lxm","price_1UnEkmB2F823WiPty2TIxzYg","price_1UTJFFB2F823WiPtJpZ3bmS6",2900,8900],
 [4,"EN","prod_VUHow4o5t6BlHT","price_1UnEkPB2F823WiPtfQanhQfA","price_1UTJFHB2F823WiPtwbpQ1KGD",2900,8900],
 [4,"ZH","prod_VUHoWwnNwtnEF5","price_1UnEjvB2F823WiPtO9fJNyt1","price_1UTJFKB2F823WiPtN4Fm1e0A",2900,8900],
 [5,"EN","prod_VUHpat9gdbI8js","price_1UnEjPB2F823WiPtyQRa8kRt","price_1UTJFMB2F823WiPt1GyyaRUp",3500,10900],
 [5,"ZH","prod_VUHpfGRBSLY91Z","price_1UnEiwB2F823WiPt0yLApcVY","price_1UTJFOB2F823WiPteyXq0EZG",3500,10900],
 [6,"EN","prod_VUHp7LOARct0n6","price_1UnEibB2F823WiPtG1Od79hd","price_1UTJFRB2F823WiPtXsDlGh4K",3500,10900],
 [6,"ZH","prod_VUHpnA3YbWRmwG","price_1UnEi2B2F823WiPtHB5rZhyW","price_1UTJFTB2F823WiPtnuQ3e74P",3500,10900],
 [7,"EN","prod_VUHph0lSXGYBEV","price_1UnEhQB2F823WiPt9gNrvvLb","price_1UTJFVB2F823WiPtP3ikfFL9",1900,5900],
 [7,"ZH","prod_VUHpKsaFGP7vWH","price_1UnEh3B2F823WiPtSws9byDl","price_1UTJFXB2F823WiPtHSVxpxpl",1900,5900],
 [8,"EN","prod_VrGmEFOKe1Ox3t","price_1UpYFeB2F823WiPtcGnMGd5m","price_1UpYFLB2F823WiPtGWjjFfOM",1900,5900],
 [8,"ZH","prod_VrGkm1jvcMdzag","price_1UpYD4B2F823WiPtbrTO7IKR","price_1UpYClB2F823WiPtnzDCMZRS",1900,5900]
]){
 const code='COM-BOOK-'+volume+'-'+suffix;
 const base=rows.find(p=>p.publicationVolume===volume&&!p.baseProductId);
 const language=suffix==='EN'?'en':'zh-Hans';
 const p=volume<=4?rows.find(r=>r.productId==='COM-BOOK-0'+volume+'-'+suffix):{
  ...base,productId:code,baseProductId:base.productId,language,
  title:base.title+' · '+(suffix==='EN'?'English':'中文')+' PDF',
  titleZh:base.titleZh+' · '+(suffix==='EN'?'English':'中文')+' PDF',
  amountMinor:myrAmount,qaPriceId:null,qaProductId:null,
  entitlementPolicy:'BOOK_0'+volume+'_'+suffix+'_PDF',
  fulfillmentType:'WATERMARKED_PDF',deliveryFormat:'FULL_PDF_DOWNLOAD',
  requiresBookPdfReadiness:true,webReaderRequired:false,
  checkoutBlockedReason:volume===8?'PRIVATE_PUBLICATION_REQUIRED':null,
  catalogVisible:volume!==8,pricingVersion:'BOOK-PDF-PER-LANGUAGE-R3'
 };
 if(p.language!==language||p.amountMinor!==myrAmount||productSalesPrices(p).USD!==usdAmount)throw Error('BOOK_CATALOGUE_CONFLICT');
 Object.assign(p,{liveProductId:parent,livePriceId:myr,liveCommerceCode:code,
  currencyPriceBindings:Object.freeze({...p.currencyPriceBindings,LIVE:Object.freeze({USD:Object.freeze({
   environment:'LIVE',currency:'USD',stripeProductId:parent,priceId:usd,amountMinor:usdAmount,
   billingType:'ONE_TIME',verified:true,evidenceRef:'R3_BOOK_LANGUAGE_PRICE_20261223'})})})});
 if(volume>4)rows.push(p);
}
const monthly=rows.find(p=>p.productId===MONTHLY_MEMBERSHIP.productId);
Object.assign(monthly,{pricingVersion:MONTHLY_MEMBERSHIP.version,interval:'month',intervalCount:1,
 includedCapabilities:MONTHLY_MEMBERSHIP.included});
// Keep archived products resolvable for existing orders. Exclude new sales.
for(const p of rows.filter(p=>['COM-REPORT-ECR-FULL','COM-ACADEMY-ECR-BASIC'].includes(p.productId))){
 Object.assign(p,{catalogVisible:false,checkoutBlockedReason:'COMMERCE_PRODUCT_RETIRED'});
}
// R3 Live catalogue, 2026-12-23. Only verified one-time course prices.
// Price metadata verified. Media, tax and release remain independent gates.
const coursePriceReceipts=[
 ["AC-BZR-BASIC","zh-Hans","USD","prod_VrGSuozOPR0jPb","price_1UpXwNB2F823WiPtTOwzlPJc",1500],
 ["AC-CROSS-BASIC","zh-Hans","USD","prod_VrGhNlRvtd80a2","price_1UpYAfB2F823WiPtRfmK3qet",1900],
 ["AC-CROSS-BASIC","zh-Hans","MYR","prod_VrGhNlRvtd80a2","price_1UpYAMB2F823WiPtCdBAgYTt",6900],
 ["AC-ICHING-BASIC","zh-Hans","USD","prod_VrGfP3EeExoxGr","price_1UpY8gB2F823WiPtDR47RT1i",900],
 ["AC-ICHING-BASIC","zh-Hans","MYR","prod_VrGfP3EeExoxGr","price_1UpY8CB2F823WiPtRzbcFAtI",2900],
 ["AC-TAROT-BASIC","zh-Hans","USD","prod_VrGdQBJf62xurg","price_1UpY6JB2F823WiPtqlDMISL9",900],
 ["AC-TAROT-BASIC","zh-Hans","MYR","prod_VrGdQBJf62xurg","price_1UpY62B2F823WiPtyzmTqqKG",2900],
 ["AC-HD-BASIC","zh-Hans","USD","prod_VrGajmfD0ZLaSF","price_1UpY3qB2F823WiPtCLl1RVkX",1500],
 ["AC-HD-BASIC","zh-Hans","MYR","prod_VrGajmfD0ZLaSF","price_1UpY3WB2F823WiPtjPpGQakc",4900],
 ["AC-NUM-BASIC","zh-Hans","USD","prod_VrGYGcUqB2ne4m","price_1UpY1lB2F823WiPte9aZidAV",900],
 ["AC-NUM-BASIC","zh-Hans","MYR","prod_VrGYGcUqB2ne4m","price_1UpY1RB2F823WiPtyf8l9kPp",2900],
 ["AC-ZWR-BASIC","zh-Hans","USD","prod_VrGVVvGzTnw9ek","price_1UpXzBB2F823WiPtQyHWuFFZ",1500],
 ["AC-ZWR-BASIC","zh-Hans","MYR","prod_VrGVVvGzTnw9ek","price_1UpXyuB2F823WiPtJZdAFSOt",4900],
 ["AC-BZR-BASIC","zh-Hans","MYR","prod_VrGSuozOPR0jPb","price_1UpXw3B2F823WiPtJyqV2r7p",4900],
 ["AC-AST-BASIC","zh-Hans","USD","prod_VrGOOr5qPJFnKi","price_1UpXsgB2F823WiPtgAOv04km",1500],
 ["AC-AST-BASIC","zh-Hans","MYR","prod_VrGOOr5qPJFnKi","price_1UpXs7B2F823WiPtJ58sQ7XT",4900],
 ["AC-CROSS-BASIC","en","USD","prod_VobaGMz4sYOlBA","price_1UnEG3B2F823WiPtbOlU4pCn",1900],
 ["AC-CROSS-BASIC","en","MYR","prod_VobaGMz4sYOlBA","price_1UmyNkB2F823WiPtFghqfeMF",6900],
 ["AC-ICHING-BASIC","en","USD","prod_VobY2fg1ffeknQ","price_1UnEHmB2F823WiPtEfoQPlxP",900],
 ["AC-ICHING-BASIC","en","MYR","prod_VobY2fg1ffeknQ","price_1UmyLgB2F823WiPt6dYv3S6v",2900],
 ["AC-TAROT-BASIC","en","USD","prod_VobWiz0WwbDlfT","price_1UnEbzB2F823WiPtFb1X9Y8p",900],
 ["AC-TAROT-BASIC","en","MYR","prod_VobWiz0WwbDlfT","price_1UmyJQB2F823WiPtbAWTNLC2",2900],
 ["AC-HD-BASIC","en","USD","prod_VobO7A4dFXXOpw","price_1UnEdzB2F823WiPt1MDUCdnn",1500],
 ["AC-HD-BASIC","en","MYR","prod_VobO7A4dFXXOpw","price_1UmyC6B2F823WiPtyobvHe8p",4900],
 ["AC-NUM-BASIC","en","USD","prod_VobM8adMYMsRDr","price_1UnEeLB2F823WiPtTfwizn1a",900],
 ["AC-NUM-BASIC","en","MYR","prod_VobM8adMYMsRDr","price_1Umy9KB2F823WiPtnLEoY9Fq",2900],
 ["AC-ZWR-BASIC","en","USD","prod_VobJt01VNqT2ix","price_1UnEemB2F823WiPtlT1KMQu8",1500],
 ["AC-ZWR-BASIC","en","MYR","prod_VobJt01VNqT2ix","price_1Umy6dB2F823WiPtRubws0KF",4900],
 ["AC-BZR-BASIC","en","USD","prod_VobFVwd5wEiXww","price_1UnEfEB2F823WiPtMP4tdK00",1500],
 ["AC-BZR-BASIC","en","MYR","prod_VobFVwd5wEiXww","price_1Umy2xB2F823WiPtkwe2uJwo",4900],
 ["AC-AST-BASIC","en","USD","prod_Vob9XqXKtHPU1c","price_1UnEfaB2F823WiPtZBeKB5Ym",1500],
 ["AC-AST-BASIC","en","MYR","prod_Vob9XqXKtHPU1c","price_1UmxxKB2F823WiPt0NdZcEsv",4900]
];
const admittedCoursePrices=new Set();
for(const [courseId,locale,currency,parent,priceId,amountMinor] of coursePriceReceipts){
 const p=rows.find(row=>row.category==='ACADEMY'&&row.courseId===courseId);
 if(!p||p.billingType!=='ONE_TIME'||p.catalogVisible!==true||productSalesPrices(p)[currency]!==amountMinor||
    (locale==='en'?parent!==p.liveProductId:locale!=='zh-Hans'||parent===p.liveProductId)||
    admittedCoursePrices.has(priceId))throw Error('ACADEMY_CATALOGUE_CONFLICT');
 admittedCoursePrices.add(priceId);
 const parents=p.courseLocaleParents?.LIVE||{},offers=p.courseLocalePriceBindings?.LIVE||{};
 if(parents[locale]&&parents[locale]!==parent||offers[locale]?.[currency])throw Error('ACADEMY_LANGUAGE_PARENT_CONFLICT');
 p.courseLocaleParents=Object.freeze({LIVE:Object.freeze({...parents,[locale]:parent})});
 const entry=Object.freeze({environment:'LIVE',currency,amountMinor,stripeProductId:parent,priceId,
  courseId,purchasedLocale:locale,languagePolicyVersion:'MULTILINGUAL-COMMERCIAL-ENTITLEMENT-R1',
  billingType:'ONE_TIME',verified:true,activeForNewPurchases:true});
 p.courseLocalePriceBindings=Object.freeze({LIVE:Object.freeze({...offers,
  [locale]:Object.freeze({...offers[locale],[currency]:entry})})});
}
export const STRIPE_PRODUCT_REGISTRY = Object.freeze(rows.map(row => Object.freeze({...row,...(row.currency==='MYR'?{currencyPrices:productSalesPrices(row),salesPricingVersion:GLOBAL_PRICING_VERSION,primarySalesCurrency:'USD'}:{})})));
export function commerceProduct(id) {
  const product = STRIPE_PRODUCT_REGISTRY.find(row => row.productId === id);
  if (!product?.active) throw Object.assign(new Error('Unknown or inactive product.'), {status:422,code:'commerce_product_invalid'});
  return product;
}
export function standardBundleProducts() {
  return eligibleReportIds('BUNDLE_2').map(id => 'COM-REPORT-' + id.replace('_FULL_REPORT','-FULL'));
}
export function commerceSelection(productId, selectedProducts = []) {
  const product=commerceProduct(productId);
  if (!Array.isArray(selectedProducts)) throw Object.assign(new Error('Invalid selection.'),{status:422,code:'bundle_selection_invalid'});
  if (!productId.includes('BUNDLE')) {
    if(selectedProducts.length) throw Object.assign(new Error('Unexpected selection.'),{status:422,code:'bundle_selection_invalid'});
    return [productId];
  }
  const n=selectedProducts.length, eligible=standardBundleProducts();
  const validCount=productId.endsWith('-2')?n===2:productId.endsWith('-3')?n===3:false;
  if(!validCount||new Set(selectedProducts).size!==n||selectedProducts.some(id=>!eligible.includes(id))) throw Object.assign(new Error('Select distinct eligible standard reports.'),{status:422,code:'bundle_selection_invalid'});
  return [...selectedProducts].sort();
}
export function commerceEntitlements(productId, selectedProducts=[]) {
  return commerceSelection(productId,selectedProducts).map(id=>({productId:id,entitlementCode:commerceProduct(id).entitlementPolicy}));
}
export function assertReportPriceParity() {
  for(const row of STRIPE_PRODUCT_REGISTRY.filter(p=>p.active&&p.category==='REPORT'&&!p.professionalReviewRequired&&p.productId.startsWith('COM-REPORT-'))){
    const id=row.productId.replace('COM-REPORT-','').replaceAll('-','_');
    const legacy=id.startsWith('BUNDLE')?id:id.replace('_FULL','_FULL_REPORT');
    if(resolveReportProduct(legacy)?.amountMinor!==row.amountMinor) throw new Error('REPORT_PRICE_AUTHORITY_DRIFT:'+row.productId);
  }
  return true;
}

// Persisted server-order compatibility; never use for fresh checkout input.
const historicalRows=[
  {
    "productId": "COM-SERVICE-NATURAL-HEALER",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10000,
    "qaProductId": "prod_VHPtICmRyTxUTJ",
    "qaPriceId": "price_1UGr3rBEKXJyHMkKycFy3VrE",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SERVICE NATURAL HEALER",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "durationMinutes": 60,
    "initialModality": "UNDECIDED"
  },
  {
    "productId": "COM-SERVICE-CASH-FLOW-GAME",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10000,
    "qaProductId": "prod_VHPtAg35IB3oWs",
    "qaPriceId": "price_1UGr3pBEKXJyHMkKgcRniO8X",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SERVICE CASH FLOW GAME",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "durationMinutes": 120
  },
  {
    "productId": "COM-SERVICE-FINANCIAL-CONSULTATION",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10000,
    "qaProductId": "prod_VHPtGMdqOKxW8w",
    "qaPriceId": "price_1UGr3nBEKXJyHMkK8TlT1TOe",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SERVICE FINANCIAL CONSULTATION",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE",
    "durationMinutes": 60
  },
  {
    "productId": "COM-SUBSCRIPTION-MONTHLY",
    "category": "MEMBERSHIP",
    "billingType": "RECURRING",
    "currency": "MYR",
    "amountMinor": 1900,
    "qaProductId": "prod_VHPt9J27xVQl7q",
    "qaPriceId": "price_1UGr3lBEKXJyHMkKOuDD7NVR",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "SUBSCRIPTION MONTHLY",
    "entitlementPolicy": "PHIOS_MEMBERSHIP",
    "fulfillmentType": "SUBSCRIPTION_ACCESS"
  },
  {
    "productId": "COM-WILL-WRITING",
    "category": "HUMAN_SERVICE",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 2900,
    "qaProductId": "prod_VHPt6JmDxsSc70",
    "qaPriceId": "price_1UGr3jBEKXJyHMkKCulLqIpr",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "WILL WRITING",
    "entitlementPolicy": "PURCHASED_INTAKE_REQUIRED",
    "fulfillmentType": "HUMAN_SERVICE"
  },
  {
    "productId": "COM-REPORT-FINANCIAL-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 15900,
    "qaProductId": "prod_VHPtDLeg1UajcN",
    "qaPriceId": "price_1UGr3gBEKXJyHMkKAmHkIrmz",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT FINANCIAL FULL",
    "entitlementPolicy": "REPORT_FINANCIAL_FULL",
    "fulfillmentType": "REPORT_ACCESS",
    "professionalReviewRequired": true
  },
  {
    "productId": "COM-REPORT-BUNDLE-5PLUS",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 15900,
    "qaProductId": "prod_VHPtWWpUFzts4C",
    "qaPriceId": "price_1UGr3eBEKXJyHMkKRDancawo",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT BUNDLE 5PLUS",
    "entitlementPolicy": "SELECTED_STANDARD_REPORTS",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-BUNDLE-3",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 9900,
    "qaProductId": "prod_VHPtwqHj0F4P7C",
    "qaPriceId": "price_1UGr3cBEKXJyHMkKWoVsrCVn",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT BUNDLE 3",
    "entitlementPolicy": "SELECTED_STANDARD_REPORTS",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-BUNDLE-2",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 6900,
    "qaProductId": "prod_VHPttr1bpn1AU8",
    "qaPriceId": "price_1UGr3aBEKXJyHMkKPnlBqWP1",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT BUNDLE 2",
    "entitlementPolicy": "SELECTED_STANDARD_REPORTS",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-ECR-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VHPtFV3gJ4MbA2",
    "qaPriceId": "price_1UGr3YBEKXJyHMkKBagvT0b3",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT ECR FULL",
    "entitlementPolicy": "REPORT_ECR_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-CROSS-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 29900,
    "qaProductId": "prod_VHPtFwBBbFdgNN",
    "qaPriceId": "price_1UGr3WBEKXJyHMkKMzKNaaEm",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT CROSS FULL",
    "entitlementPolicy": "REPORT_CROSS_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-HD-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 12900,
    "qaProductId": "prod_VHPtAElGHLi3gh",
    "qaPriceId": "price_1UGr3UBEKXJyHMkK4u9lYF0A",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT HD FULL",
    "entitlementPolicy": "REPORT_HD_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-PROFILE-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VHPtnVjpP4CUMG",
    "qaPriceId": "price_1UGr3RBEKXJyHMkKteu1HeRH",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT PROFILE FULL",
    "entitlementPolicy": "REPORT_PROFILE_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-NUMEROLOGY-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VHPtzvhrG3VnuD",
    "qaPriceId": "price_1UGr3PBEKXJyHMkKH6EsZNQy",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT NUMEROLOGY FULL",
    "entitlementPolicy": "REPORT_NUMEROLOGY_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-ASTROLOGY-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VHPtQk6R2hKboU",
    "qaPriceId": "price_1UGr3NBEKXJyHMkKXBx8geSX",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT ASTROLOGY FULL",
    "entitlementPolicy": "REPORT_ASTROLOGY_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-ZIWEI-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VHPt5VvsD8UtOj",
    "qaPriceId": "price_1UGr3LBEKXJyHMkKOGsjmm4C",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT ZIWEI FULL",
    "entitlementPolicy": "REPORT_ZIWEI_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-REPORT-BAZI-FULL",
    "category": "REPORT",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 3900,
    "qaProductId": "prod_VHPthmjwXsFaSG",
    "qaPriceId": "price_1UGr3JBEKXJyHMkK8gOJBTe7",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "REPORT BAZI FULL",
    "entitlementPolicy": "REPORT_BAZI_FULL",
    "fulfillmentType": "REPORT_ACCESS"
  },
  {
    "productId": "COM-BOOK-07",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 5900,
    "qaProductId": "prod_VGP1BLTCYDrb91",
    "qaPriceId": "price_1UFsDJBEKXJyHMkKSjpjX9cy",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book VII · Reality Navigation",
    "entitlementPolicy": "BOOK_07_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-06",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 5900,
    "qaProductId": "prod_VGP0cERwXu94fE",
    "qaPriceId": "price_1UFsCmBEKXJyHMkKf8oIIZOw",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book VI · Reality Observation",
    "entitlementPolicy": "BOOK_06_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-05",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 10900,
    "qaProductId": "prod_VGP0CeBp5eJPAD",
    "qaPriceId": "price_1UFsCEBEKXJyHMkKuRZ9kLcl",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book V · Reality Differentiation",
    "entitlementPolicy": "BOOK_05_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-04",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGOzuWuFgFxjZB",
    "qaPriceId": "price_1UFsBBBEKXJyHMkKA5xMRsFa",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book IV · Reality Expansion",
    "entitlementPolicy": "BOOK_04_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-03",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGOnfMW59B4xyJ",
    "qaPriceId": "price_1UFrzXBEKXJyHMkKjL6kjuFT",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book III · Reality Continuity",
    "entitlementPolicy": "BOOK_03_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-02",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGOm5pFpxQlAqG",
    "qaPriceId": "price_1UFryrBEKXJyHMkKyqtxoNgm",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book II · Reality Runtime",
    "entitlementPolicy": "BOOK_02_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  },
  {
    "productId": "COM-BOOK-01",
    "category": "BOOK",
    "billingType": "ONE_TIME",
    "currency": "MYR",
    "amountMinor": 8900,
    "qaProductId": "prod_VGNrkqQT5jOa8O",
    "qaPriceId": "price_1UFr6EBEKXJyHMkKNFEDlDg5",
    "liveProductId": null,
    "livePriceId": null,
    "active": true,
    "title": "PHI OS Book I · Reality Formation",
    "entitlementPolicy": "BOOK_01_FULL_ACCESS",
    "fulfillmentType": "DIGITAL_ACCESS"
  }
];
export function commerceOrderProduct(order){
 // Price IDs coincide across two catalogue snapshots. Resolve only from the
 // stored order's environment, currency, provider ID and exact paid amount.
 if(order?.product_id===MONTHLY_MEMBERSHIP.productId&&!JSON.parse(order.context_json||'{}').continuityRefill){
  const p=commerceProduct(order.product_id),env=order.environment,cc=order.currency;
  if(!['LIVE','QA'].includes(env)||!['MYR','USD'].includes(cc))throw Error('MEMBERSHIP_ORDER_SCOPE');
  const historical=order.amount_minor===(cc==='USD'?500:1900);
  const priceId=historical&&env==='QA'?(cc==='USD'?'price_1UnF0aBEKXJyHMkKYcOyEYee':'price_1UGr3lBEKXJyHMkKOuDD7NVR'):cc==='USD'?p.currencyPriceBindings[env].USD.priceId:env==='LIVE'?p.livePriceId:p.qaPriceId;
  if(order.qa_price_id!==priceId||!historical&&order.amount_minor!==MONTHLY_MEMBERSHIP.prices[cc])throw Error('MEMBERSHIP_ORDER_MISMATCH');
  return Object.freeze({...p,amountMinor:order.amount_minor,currency:cc,qaPriceId:priceId,
   qaProductId:env==='LIVE'?p.liveProductId:p.qaProductId,
   pricingVersion:historical?'MONTHLY_LEGACY':p.pricingVersion});
 }
 if(order?.product_id==='COM-REPORT-CROSS-FULL'){
  const previous=order.environment==='LIVE'?commerceStripeProduct(previousCrossProduct,'LIVE'):previousCrossProduct;
  if(order.qa_price_id===previous.qaPriceId&&order.amount_minor===previous.amountMinor)return previous;
 }
 if(order?.product_id==='COM-REPORT-FINANCIAL-FULL'){
  const previous=order.environment==='LIVE'?commerceStripeProduct(previousFinancialProduct,'LIVE'):previousFinancialProduct;
  if(order.qa_price_id===previous.qaPriceId&&order.amount_minor===previous.amountMinor)return previous;
 }
 const registered=STRIPE_PRODUCT_REGISTRY.find(p=>p.productId===order?.product_id);
 const base=registered?commerceStripeProduct(registered,order?.environment||'QA',order?.currency||'MYR',{locale:JSON.parse(order.context_json||'{}').academyAccess?.purchasedLocale,priceId:order.qa_price_id}):registered;
 const current=base?continuityRefillProduct(base,JSON.parse(order.context_json||'{}')):base;
 if(order?.product_id==='COM-REPORT-FINANCIAL-FULL'&&current?.qaPriceId===order.qa_price_id&&current.amountMinor!==order.amount_minor){
  const presentation=validateOrderReportPresentation(current,order);
  if(presentation?.pricingVersion!=='MULTILINGUAL-COMMERCIAL-R1'||presentation.reportLanguageMode!=='BILINGUAL'){
   throw Object.assign(Error('Stored financial product amount not recognized.'),{status:422,code:'commerce_provider_mismatch'});
  }
 }
 if(current?.qaPriceId===order?.qa_price_id)return current;
 const historic=historicalRows.find(p=>p.productId===order?.product_id&&p.qaPriceId===order?.qa_price_id);
 if(!historic)throw Object.assign(Error('Stored product price not recognized.'),{status:422,code:'commerce_provider_mismatch'});
 return Object.freeze(historic);
}
export function commerceOrderEntitlements(order){
 const product=commerceOrderProduct(order),selected=JSON.parse(order.selected_products_json||'[]');
 const ids=product.productId.includes('BUNDLE')?selected:[product.productId];
 return ids.map(productId=>{const p=STRIPE_PRODUCT_REGISTRY.find(p=>p.productId===productId);if(!p||!p.entitlementPolicy)throw Error('ORDER_ENTITLEMENT_PRODUCT_UNKNOWN');return {productId,entitlementCode:p.entitlementPolicy};});
}
