import {createPendingNativeAdapter} from './paid-report-pending-native-adapter.js';
import {requireFullPublicationOwnerR32} from './full-publication-owner-gate-r32.js';
export function createAstrologyPendingAdapter(dependencies){
 return createPendingNativeAdapter({methodCode:'AST',productId:'COM-REPORT-ASTROLOGY-FULL',sourceFamily:'AST_NATIVE_CALCULATION',sectionCount:10,publicationVerifier:requireFullPublicationOwnerR32},dependencies);
}

import {prepareAstPaidAuthoringHandoffR1} from '../ast-full-production/ast-paid-authoring-handoff-r1.js';
// Opt-in current-subject successor; shared registration/admission stays with C4.
// Reuse every shared lifecycle stage and the existing full-publication verifier.
// The source owner must return a complete subject-bound publication. A native
// reading or a locally printed calculation is never accepted as that source.
export function createAstrologyCurrentSubjectAdapterR1({publicationVersion,requiredSectionIds,nativeOwner,loadFullSource}={}){
 if(typeof loadFullSource!=='function')throw Object.assign(Error('AST_FULL_PUBLICATION_OWNER_HANDOFF_REQUIRED'),{code:'AST_FULL_PUBLICATION_OWNER_HANDOFF_REQUIRED',status:409});
 return createAstrologyPendingAdapter({publicationVersion,requiredSectionIds,nativeOwner,async loadSource(context,job){
  const prepared=await prepareAstPaidAuthoringHandoffR1(context,{personId:job.personId,reportLocale:job.presentation?.reportLocale});
  const b=prepared.subjectBinding;
  if(b.ownerAccountId!==job.ownerAccountId||b.personId!==job.personId||b.personVersion!==job.personVersion||b.inputDigest!==job.inputDigest||prepared.authorityDigest!==job.authorityDigest)throw Object.assign(Error('AST_CURRENT_SUBJECT_AUTHORITY_MISMATCH'),{code:'AST_CURRENT_SUBJECT_AUTHORITY_MISMATCH',status:409});
  return loadFullSource(context,job,prepared);
 }});
}

// Explicit server-only one-time authoring successor; default pending factory unchanged.
export {createAstR6AuthoringPhaseAdapter as createAstrologyR6AuthoringAdapter} from './ast-r6-authoring-phase-adapter.js';
