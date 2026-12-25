import assert from 'node:assert/strict';
import {commerceEntitlements} from '../../functions/pws/commercial/stripe-product-registry.js';
import {resolveBookPdfSource} from '../../functions/commerce/book-product-registry.js';

// Verify the added SKUs before running the original 16-product snapshot assertions.
export function originalBookScope(registry){
 const books=registry.filter(p=>p.category==='BOOK');
 assert.equal(books.length,24);
 assert.equal(new Set(books.map(p=>p.productId)).size,24);
 const added=new Set();
 const live=new Set();
 for(const [volume,baseId,MYR,USD] of [
   [5,'COM-BOOK-05',10900,3500],[6,'COM-BOOK-CONFIGURATION',10900,3500],
   [7,'COM-BOOK-06',5900,1900],[8,'COM-BOOK-07',5900,1900]
 ]){
  for(const [suffix,language] of [['EN','en'],['ZH','zh-Hans']]){
   const id='COM-BOOK-'+volume+'-'+suffix;
   const row=books.find(p=>p.productId===id);
   assert.ok(row,id);
   assert.equal(row.baseProductId,baseId);
   assert.equal(row.publicationVolume,volume);
   assert.equal(row.publicationBookCode,'BOOK-'+volume);
   assert.equal(row.language,language);
   assert.equal(row.active,volume!==8);
   assert.equal(row.catalogVisible,volume!==8);
   assert.equal(row.billingType,'ONE_TIME');
   assert.deepEqual(row.currencyPrices,{MYR,USD});
   assert.equal(row.amountMinor,MYR);
   assert.equal(row.qaPriceId,null);
   assert.equal(row.fulfillmentType,'WATERMARKED_PDF');
   assert.equal(row.deliveryFormat,'FULL_PDF_DOWNLOAD');
   assert.equal(row.requiresBookPdfReadiness,true);
   assert.equal(row.entitlementPolicy,'BOOK_0'+volume+'_'+suffix+'_PDF');
   assert.match(row.liveProductId,/^prod_/);
   assert.match(row.livePriceId,/^price_/);
   live.add(row.liveProductId);live.add(row.livePriceId);
   if(volume===8){
    assert.equal(row.checkoutBlockedReason,'PRIVATE_PUBLICATION_REQUIRED');
    assert.throws(()=>commerceEntitlements(id),e=>e.code==='commerce_product_invalid');
    assert.throws(()=>resolveBookPdfSource({},id),e=>e.code==='PRIVATE_PUBLICATION_REQUIRED');
   }else{
    assert.equal(resolveBookPdfSource({},id).language,language);
    assert.deepEqual(commerceEntitlements(id),[{productId:id,entitlementCode:row.entitlementPolicy}]);
   }
   added.add(id);
  }
 }
 assert.equal(live.size,16);
 assert.equal(added.size,8);
 return registry.filter(row=>!added.has(row.productId));
}
