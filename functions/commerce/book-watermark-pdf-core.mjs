import {PDFDocument,StandardFonts,rgb,degrees} from 'pdf-lib';
import {sha256Hex} from './commerce-crypto.js';
import {verifiedBookSourceHead} from './book-product-registry.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
// The original Book watermark PDF stage. This runs in the publication host
// (Node or its isolated browser), never in a Pages request isolate. It owns no
// order, grant, key, public URL or callback authority.
export async function renderBookPurchaseWatermarkCore({sourceBytes,source,sourceHead,watermark,destinationObjectKey}={}){
 if(!(sourceBytes instanceof Uint8Array)||!verifiedBookSourceHead(watermark?.productId,source,sourceHead)||sourceBytes.byteLength!==source.byteSize)fail('BOOK_WATERMARK_SOURCE_IDENTITY_MISMATCH');
 if(await sha256Hex(sourceBytes)!==source.sourceSha256)fail('BOOK_WATERMARK_SOURCE_DIGEST_MISMATCH');
 if(!/^[A-Za-z0-9_:-]{1,120}$/.test(watermark.customerId||'')||!/^pur_[A-Za-z0-9_-]{1,120}$/.test(watermark.purchaseId||'')||destinationObjectKey!==`private/books/${watermark.productId.toLowerCase()}/watermarked/${watermark.purchaseId}.pdf`)fail('BOOK_WATERMARK_PURCHASE_BINDING_REQUIRED');
 const document=await PDFDocument.load(sourceBytes,{updateMetadata:false,ignoreEncryption:false});
 if(document.getPageCount()!==source.pageCount)fail('BOOK_WATERMARK_PAGE_COUNT_MISMATCH');
 const font=await document.embedFont(StandardFonts.Helvetica),owner=await sha256Hex(watermark.customerId),mark=`PHI OS | Personal use | ${owner.slice(0,16)} | ${watermark.purchaseId}`;
 for(const page of document.getPages()){
  const {width,height}=page.getSize(),size=Math.min(9,Math.max(5,(width-24)/(font.widthOfTextAtSize(mark,1)||1)));
  page.drawText(mark,{x:12,y:Math.max(8,height*.015),size,font,color:rgb(.25,.25,.25),opacity:.65});
  const diagonal=`PHI OS - ${owner.slice(0,12)}`,large=Math.min(24,width/(font.widthOfTextAtSize(diagonal,1)*1.4));
  page.drawText(diagonal,{x:width*.14,y:height*.36,size:large,font,color:rgb(.42,.42,.42),opacity:.075,rotate:degrees(32)});
 }
 const bytes=await document.save({useObjectStreams:true,addDefaultPage:false});
 const hash=await sha256Hex(bytes);
 return {bytes,httpMetadata:{contentType:'application/pdf',contentDisposition:`attachment; filename="${source.bookCode}-${source.language}.pdf"`},customMetadata:{productId:source.productId,language:source.language,sourceSha256:source.sourceSha256,purchaseId:watermark.purchaseId,pageCount:String(source.pageCount),watermarkVersion:'PHIOS_BOOK_PRIVATE_WATERMARK_R1',contentSha256:hash,ownerBindingDigest:owner},sourcePageCount:source.pageCount,watermarkedPageCount:document.getPageCount(),contentSha256:hash};
}
