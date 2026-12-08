// Content ingestion normalization, not a CSS counter or a prose rewrite.
import approvedR24 from '../../content/ecr-phi-card/customer-reading-r2/editorial-deltas-r24.json';
export function normalizeReadingParagraphs(paragraphs){
 let number=0;
 return paragraphs.map(paragraph=>{
  const clean=String(paragraph).replace(/\*\*/g,'').replace(/^\*+(?=\S)/,'').replace(/\*+$/,'').replace(/(^|[\s(])_(?=[A-Za-z])/g,'$1').replace(/_$/,'');
  return clean.split('\n').map(line=>{const match=/^(\s*)\d+[.)]\s+([\s\S]*)$/.exec(line);if(match)return match[1]+(++number)+'. '+match[2];if(line.trim())number=0;return line;}).join('\n');
 });
}

// Only this bundled, Owner-bound source can provide accepted replacements.
// copy.editorialDeltas is never treated as a permission supplied by a caller.
export function acceptedR24Reading(body,cardId,locale){
 if(approvedR24.status!=='OWNER_ACCEPTED_EXACT20_R24')return {body,applied:[]};
 if(approvedR24.acceptance?.recordId!=='OWNER-CONSOLIDATED-ACCEPTANCE-ECR-PHI-20261207'||approvedR24.acceptance.sha256!=='36971405452274ea4d3550074e2bff6d012f6b208f90b12588d1df5f9f8b4c03'||approvedR24.deltas.length!==20||new Set(approvedR24.deltas.map(d=>d.deltaId)).size!==20)throw Error('PHI_CARD_R24_ACCEPTED_SOURCE_CHANGED');
 if(approvedR24.deltas.some(d=>!['en','zh-Hans'].includes(d.locale)||d.status!=='OWNER_ACCEPTED_EXACT_DELTA'||!((['ECR-PC-F05','ECR-PC-F07'].includes(d.cardId)&&d.section==='examples')||(/^ECR-PC-P0[1-8]$/.test(d.cardId)&&d.section==='sourceBoundary'))||d.deltaId!==d.cardId+'-'+d.locale+'-'+d.section))throw Error('PHI_CARD_R24_ACCEPTED_SOURCE_CHANGED');
 const applicable=approvedR24.deltas.filter(d=>d.cardId===cardId&&d.locale===locale);
 let effective=body;const applied=[];
 for(const d of applicable){
  const allowed=(['ECR-PC-F05','ECR-PC-F07'].includes(cardId)&&d.section==='examples')||(/^ECR-PC-P0[1-8]$/.test(cardId)&&d.section==='sourceBoundary');
  if(!allowed||d.status!=='OWNER_ACCEPTED_EXACT_DELTA'||d.deltaId!==cardId+'-'+locale+'-'+d.section||body.sha256!==d.baseLanguageSHA256||JSON.stringify(body[d.section])!==JSON.stringify(d.before)||!Array.isArray(d.after)||!d.after.length)throw Error('PHI_CARD_R24_BASE_OR_SCOPE_CHANGED');
  effective={...effective,[d.section]:d.after};applied.push({deltaId:d.deltaId,effectiveLanguageFieldsSHA256:d.effectiveLanguageFieldsSHA256,acceptance:approvedR24.acceptance});
 }
 return {body:effective,applied};
}

export function fixedReadingLevels(sections,reflectionQuestion){
 return {quick:{glance:sections.glance,invitation:sections.invitation},deep:{examples:sections.examples,approach:sections.approach,watch:sections.watch},practice:{action:sections.action,reflectionQuestion}};
}
