import {renderBookPurchaseWatermarkCore} from './book-watermark-pdf-core.mjs';
export async function renderBookPurchaseWatermark(args){
 if(!globalThis.process?.versions?.node)throw Object.assign(Error('BOOK_NODE_PUBLICATION_HOST_REQUIRED'),{code:'BOOK_NODE_PUBLICATION_HOST_REQUIRED',status:409});
 return renderBookPurchaseWatermarkCore(args);
}
