import {buildAstDiagramData} from './ast-diagram-data-builder.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {loadCanonicalPersonSubject} from '../account/canonical-person-store.js';
import {prepareAstrologyCustomerNativeInputs} from '../report-delivery/astrology-customer-native-inputs.js';
import {buildAstCurrentSubjectAuthoringPackR2} from './ast-current-subject-authoring-pack-r2.js';
import {buildAstThreeCallRequests} from './ast-three-call-manuscript.js';
// Preparation only. Preserve the native-v2 calculation and current-subject
// authoring authority; never rebind reference prose as this person's report.
export async function prepareAstPaidAuthoringHandoffR1(context,{personId,reportLocale}={}){
 if(!['en','zh-Hans','bilingual'].includes(reportLocale))throw Object.assign(Error('AST_REPORT_LOCALE_REQUIRED'),{code:'AST_REPORT_LOCALE_REQUIRED',status:422});
 const native=await prepareAstrologyCustomerNativeInputs(context,{personId,locale:reportLocale==='bilingual'?'zh-Hans':reportLocale});
 const subject=await loadCanonicalPersonSubject(context.env,native.ownerAccountId,personId);
 const pack=await buildAstCurrentSubjectAuthoringPackR2({native,subject});
 // The current authoring pack carries admitted house-ruler routes which the
 // legacy workspace synthesis does not expose. Use that same current authority
 // for diagrams, never an empty legacy route array or invented routes.
 const diagramData=buildAstDiagramData({canonicalProjection:native.execution.canonicalProjection,r4Projection:native.workspace.professionalSemanticProjection,r5Synthesis:pack,sourceDigests:{calculation:native.calculationDigest,authority:pack.authoringPackDigest}});
 const locales=reportLocale==='bilingual'?['zh-Hans','en']:[reportLocale];
 // Trace time is retained in native evidence but is not an order identity.
 // Every calculated value, rule version, source limitation and subject field
 // remains in the semantic identity; only the observed per-run timestamp and
 // its three derived digests are substituted in this separate identity view.
 const identityCalculation=structuredClone(native.execution.canonicalProjection);delete identityCalculation.execution.executedAt;
 const stableCalculationDigest=await sha256Stable(identityCalculation);
 const identityPack=structuredClone(pack);delete identityPack.authoringPackDigest;identityPack.canonicalProjectionDigest=stableCalculationDigest;identityPack.subjectBinding.calculationDigest=stableCalculationDigest;
 const authorityDigest=await sha256Stable(identityPack);
 const requests=locales.flatMap(locale=>buildAstThreeCallRequests(pack,{locale}));
 return {version:'AST_CURRENT_SUBJECT_PAID_AUTHORING_HANDOFF_R1',subjectBinding:pack.subjectBinding,authorityDigest,authorityIdentityVersion:'AST_CURRENT_ORDER_AUTHORITY_R1',identityExcludedTraceFields:['calculation.execution.executedAt'],stableCalculationDigest,reportConsentRef:subject.reportConsent.consentId,calculation:native.execution.canonicalProjection,authoringPack:pack,diagramData,requests,reportLocale,requestScope:'UNEXECUTED_CURRENT_SUBJECT_MANUSCRIPT_PLAN',sourceLimitations:pack.sourceLimitations,providerCalls:0,customerPublicationAllowed:false,commercialAdmission:false};
}
