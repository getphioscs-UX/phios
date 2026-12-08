import {normalizeReadingParagraphs,acceptedR24Reading,fixedReadingLevels} from './ecr-reading-format-r23.js';
const fields=['glance','invitation','examples','approach','watch','action'];
export function selectFixedCustomerReading(copy,card,locale){
 if(!['zh-Hans','en'].includes(locale))throw Error('CARD_LANGUAGE_INVALID');
 const entry=copy?.cards?.[card.cardId],body=entry?.locales?.[locale];
 if(!body||fields.some(k=>!Array.isArray(body[k])||!body[k].length))return {status:'READING_COPY_MISSING',locale,missingLanguage:locale};
 const code=card.cardId.replace('ECR-PC-',''),pattern=new RegExp('\\b'+code+'\\b','g');
 // Deterministic display alias only; the supplied prose and hash remain immutable.
 const display=ps=>normalizeReadingParagraphs(ps).map(p=>p.replace(pattern,card.title[locale]));
 const revision=acceptedR24Reading(body,card.cardId,locale),effective=revision.body;
 const sections=Object.fromEntries(fields.map(k=>[k,display(effective[k])]));
 const phase=card.groupId==='PHASE',sourceBoundary=display(effective.sourceBoundary||[]),originalSourceBoundary=display(body.sourceBoundary||[]);
 // Accepted R24 phase copy is shown naturally; the original technical disclosure stays intact.
 // Without an accepted replacement the original R23 display contract remains.
 const boundary=phase?(revision.applied.length?sourceBoundary:sections.watch):sourceBoundary;
 const editorialCandidates=(copy.editorialDeltas?.deltas||[]).filter(d=>d.cardId===card.cardId&&d.locale===locale).map(d=>({deltaId:d.deltaId,status:d.status,section:d.section,addition:d.addition,reason:d.reason}));
 return {status:copy.status==='R2_BASELINE_CONTENT_APPROVED_FORMAT_CORRECTION_VERIFIED'?'R2_BASELINE_CONTENT_APPROVED':'LOCAL_R2_COPY_REVIEW_CANDIDATE',formatStatus:'FORMAT_CORRECTION_VERIFIED',locale,version:copy.schemaVersion,sha256:body.sha256,sections,boundary,technicalDisclosureBoundary:phase?originalSourceBoundary:[],editorialCandidates:editorialCandidates.filter(d=>!revision.applied.some(a=>a.deltaId===d.deltaId)),...(revision.applied.length?{acceptedEditorialVersion:'R24_EXACT20_OWNER_ACCEPTED',appliedEditorialDeltas:revision.applied,baseLanguageSHA256:body.sha256,sha256Meaning:'IMMUTABLE_R23_LANGUAGE_SOURCE_NOT_EFFECTIVE_PRESENTATION'}:{}),readingLevels:fixedReadingLevels(sections,card.observationPrompt[locale]),reflectionQuestion:card.observationPrompt[locale],source:entry.source,presentationAlias:{from:code,to:card.title[locale]}};
}
