const text=(locale,en,zh)=>locale?.startsWith('zh')?zh:en;
export function reportLanguageChoices(options,locale='en'){
 return [{value:'',label:text(locale,'Choose a language','请选择语言')},...options.filter(x=>['en','zh-Hans','bilingual'].includes(x.reportLocale)).map(x=>({value:x.reportLocale,label:x.reportLocale==='zh-Hans'?'中文':x.reportLocale==='en'?'English':'中文 + English'}))];
}
export function commerceCustomerMessage(code,locale='en'){
 if(['commerce_authentication_required','ACCOUNT_REQUIRED'].includes(code))return text(locale,'Please sign in, then return to this purchase.','请先登录，再返回本次购买。');
 if(code==='COMMERCE_PRODUCT_NOT_OPEN')return text(locale,'This offering is not open for purchase yet. No payment has been started. Your existing purchases remain in Account.','本项服务暂未开放购买，本次未发起付款。已有购买仍保留在账户中。');
 if(/MEMBERSHIP_|STORAGE_SCHEMA_NOT_READY|STORAGE_BINDING_UNAVAILABLE|CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED/.test(code||''))return text(locale,'Membership is temporarily unavailable. No payment has been started. Your saved answers and existing purchases remain in Account.','会员服务暂未开放，本次未发起付款。已保存的回答和既有购买仍保留在账户中。');
 if(/BOOK_DELIVERY_NOT_READY|BOOK_LANGUAGE_VERSION_REQUIRED|book_pdf_|commerce_book_/.test(code||''))return text(locale,'This book edition is not ready for purchase. No payment has been started. You can read the preview or reopen an existing purchase in Account.','这本书的所选版本暂未开放购买，本次未发起付款。你可以阅读预览，或在账户重开已有购买。');
 if(/SYMBOLIC.*(SOURCE|SPECIAL_USE|READING|REVIEW|RELEASE|RIGHTS)|REPORT.*(READINESS|ADMISSION)|P9_/.test(code||''))return text(locale,'This reading is not ready for purchase. Return to your reading or choose another available service.','这份阅读暂未开放购买。请返回阅读页面，或选择其他已开放的服务。');
 if(/stripe_.*(price|gate|binding)|commerce_qa_gate_closed|COMMERCE_PRODUCT_RETIRED/.test(code||''))return text(locale,'This purchase is currently unavailable. Your existing purchases remain in Account.','本项购买暂不可用，已有购买记录仍可在账户查看。');
 if(code==='checkout_attempt_closed')return text(locale,'This checkout has ended. Check Purchases before starting again.','本次结账已结束，请先查看购买记录，再决定是否重新开始。');
 return text(locale,'We could not confirm checkout. Check Purchases, or retry the same request. Your selection has been kept.','暂时无法确认结账状态。请查看购买记录，或重试本次请求；已保留你的选择。');
}
export function commerceAvailabilityMessage(product,locale='en'){
 if(product?.checkoutAvailable!==false)return '';
 if(product.checkoutBlockedReason)return commerceCustomerMessage(product.checkoutBlockedReason,locale);
 return text(locale,'This offering is not open for purchase yet. No payment has been started. Your existing purchases remain in Account.','本项服务暂未开放购买，本次未发起付款。已有购买仍保留在账户中。');
}
