// Transport permission for an unsaved public question only. No private contexts,
// follow-up records, paid tasks, report generation or provider admission.
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const only=(v,keys)=>Object.keys(v).every(k=>keys.includes(k));
// Explicit unsaved scam review reaches the existing deterministic handler only.
function publicScamReview(body){
 if(!plain(body)||!only(body,['question','task','locale','jurisdiction','bankJurisdiction','eventJurisdiction','exposure','knowledgeContext','contexts','questionOnly','guidedContext','contextConsent','guidedRouting','methodGuidanceRequested','followUpContext']))return false;
 if(body.knowledgeContext!=null)return false;
 if(body.task!=='SCAM_CHECK'||typeof body.question!=='string'||!body.question.trim()||body.question.length>2000||!['en','zh-Hans'].includes(body.locale))return false;
 if(!Array.isArray(body.contexts)||body.contexts.length||body.questionOnly!==true||body.guidedRouting!==false||body.methodGuidanceRequested!==false||body.followUpContext!=null)return false;
 if(!plain(body.guidedContext)||Object.keys(body.guidedContext).length||!plain(body.contextConsent)||Object.keys(body.contextConsent).length)return false;
 if(['jurisdiction','bankJurisdiction','eventJurisdiction'].some(k=>!['UNKNOWN','MY','SG','US','GB','AU'].includes(body[k])))return false;
 const allowed=['PAID_OR_LOST','CREDENTIALS_SHARED','APP_INSTALLED','SCREEN_SHARED','IDENTITY_SHARED'];
 return Array.isArray(body.exposure)&&body.exposure.length<=allowed.length&&new Set(body.exposure).size===body.exposure.length&&body.exposure.every(x=>allowed.includes(x));
}
// ENTRY is the same unsaved public knowledge lane only when no private inputs
// or method execution have been requested. The handler normalizes this exact shape.
export function publicEntryAskRequest(body){
 if(!plain(body)||body.task!=='ENTRY'||body.followUpContext!=null||body.knowledgeContext!=null)return false;
 const contexts=body.contexts;
 if(!Array.isArray(contexts)||contexts.length>1||contexts.some(c=>!plain(c)||!only(c,['contextType','contextRef'])||c.contextType!=='KNOWLEDGE'||c.contextRef!=null&&c.contextRef!=='PHIOS_GOVERNED_KNOWLEDGE'))return false;
 return publicBasicAskRequest({...body,task:'KNOWLEDGE_BASIC',questionOnly:false,contexts:[{contextType:'KNOWLEDGE',contextRef:'PHIOS_GOVERNED_KNOWLEDGE'}]});
}
function publicArticleContext(body,ref){
 if(!/^ARTICLE:[a-z0-9][a-z0-9-]{0,119}$/.test(ref||''))return false;
 const k=body.knowledgeContext;if(k==null)return true;
 if(!plain(k)||!only(k,['contextType','contextRef','contextRoute','contextLabel','contextSummary','relatedKnowledgeRef','readingPath','sourceVersion','retrievalScope']))return false;
 return (k.contextType==null||k.contextType==='KNOWLEDGE')&&(k.contextRef==null||k.contextRef===ref)&&(k.relatedKnowledgeRef==null||k.relatedKnowledgeRef===ref)&&k.retrievalScope==null&&Object.values(k).every(v=>v==null||typeof v==='string'&&v.length<=500);
}
export function publicBasicAskRequest(body){
 if(body?.task==='ENTRY')return publicEntryAskRequest(body);
 if(body?.task==='SCAM_CHECK')return publicScamReview(body);
 if(!plain(body)||!only(body,['question','task','followUpContext','locale','guidedRouting','methodGuidanceRequested','questionOnly','contexts','knowledgeContext','guidedContext','contextConsent']))return false;
 if(typeof body.question!=='string'||!body.question.trim()||body.question.length>500||body.task!=='KNOWLEDGE_BASIC'||!['en','zh-Hans'].includes(body.locale))return false;
 if(body.methodGuidanceRequested===true)return false;
 if(body.followUpContext!=null){const f=body.followUpContext,match=typeof f.parentAnswerId==='string'&&f.parentAnswerId.match(/^CX3-COMPANY:MYX:\d{4}:([a-f0-9]{64})$/);if(!plain(f)||!only(f,['parentAnswerId','groundingBundleId','followUpDepth'])||!match||f.groundingBundleId!==match[1]||!Number.isInteger(f.followUpDepth)||f.followUpDepth<1||f.followUpDepth>3)return false;}
 if(body.guidedRouting!==undefined&&typeof body.guidedRouting!=='boolean')return false;
 if(body.methodGuidanceRequested!==undefined&&body.methodGuidanceRequested!==false)return false;
 if(body.questionOnly!==undefined&&body.questionOnly!==false)return false;
 if(!Array.isArray(body.contexts)||body.contexts.length!==1)return false;
 const c=body.contexts[0];if(!plain(c)||!only(c,['contextType','contextRef'])||c.contextType!=='KNOWLEDGE')return false;
 const selectedArticle=publicArticleContext(body,c.contextRef);if(!selectedArticle&&(c.contextRef!=null&&c.contextRef!=='PHIOS_GOVERNED_KNOWLEDGE'||body.knowledgeContext!=null))return false;
 if(body.contextConsent!=null&&(!plain(body.contextConsent)||!only(body.contextConsent,['CURRENT_REALITY'])||body.contextConsent.CURRENT_REALITY!==false))return false;
 if(body.guidedContext!=null&&(!plain(body.guidedContext)||!only(body.guidedContext,['whatIsHappening','howLong','whatChanged','whatMattersMostNow'])||Object.values(body.guidedContext).some(v=>v!=='')))return false;
 return true;
}
