import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
import {preparePurchasedSymbolicReportReview,preparePurchasedSymbolicSourceBoundQaReview} from './symbolic-commercial-report-review-r1.js';
import {serializeTarotKeyedResponse} from './symbolic-tarot-keyed-output-contract-r1.js';
import {validateSymbolicReportDraft} from './symbolic-formal-report-r1.js';

// The caller supplies verified server inputs and its existing authorized provider profile.
export async function preparePurchasedSymbolicProviderData(verifiedInput, profile, sourcePolicy={}) {
  return prepareProviderData(verifiedInput,profile,input=>preparePurchasedSymbolicReportReview(input,sourcePolicy));
}

export async function preparePurchasedSymbolicSourceBoundQaProviderData(verifiedInput, profile) {
  return prepareProviderData(verifiedInput,profile,preparePurchasedSymbolicSourceBoundQaReview);
}

async function prepareProviderData(verifiedInput, profile, prepareReview) {
  if (typeof profile?.model !== 'string' || !profile.model.trim() ||
      !Number.isSafeInteger(profile.maxOutputTokens) || profile.maxOutputTokens < 1) {
    throw Error('SYMBOLIC_PAID_PROVIDER_PROFILE_REQUIRED');
  }
  const prepared = await prepareReview(verifiedInput);
  const {review,schema,instructions,binding} = prepared;
  const tarot = review.snapshot.method === 'TAROT';
  const payload = {
    model:profile.model, store:false, max_output_tokens:profile.maxOutputTokens,
    input:[{role:'system',content:instructions},{role:'user',content:JSON.stringify(review)}],
    text:{format:{type:'json_schema',name:tarot?'c5_tarot_card_slots_r1':'c5_iching_report_r1',strict:true,schema}}
  };
  return {
    payload, prepared, payloadDigest:await sha256Hex(canonicalJson(payload)),
    bindingDigest:await sha256Hex(canonicalJson({binding,reviewDigest:review.reviewDigest,qaSourceDigest:prepared.sourceUse?.digest??null})),
    sourceDigest:await sha256Hex(canonicalJson(review.snapshot)),
    providerExecutionAuthorized:false,publicationAllowed:false
  };
}

export function validatePurchasedSymbolicProviderBody(prepared, raw) {
  if (typeof raw !== 'string' || !raw.length || raw.length > 200000) {
    throw Error('SYMBOLIC_PAID_PROVIDER_BODY_INVALID');
  }
  const {review,schema} = prepared;
  const draft = review.snapshot.method === 'TAROT'
    ? serializeTarotKeyedResponse(raw,review,schema,validateSymbolicReportDraft).draft
    : JSON.parse(raw);
  const validation = validateSymbolicReportDraft(review,draft);
  if (validation.state !== 'STRUCTURE_VALID_HUMAN_REVIEW_REQUIRED' || validation.publicationAllowed !== false) {
    throw Error('SYMBOLIC_PAID_STRUCTURE_REQUIRED');
  }
  return {draft,validation,publicationAllowed:false};
}

