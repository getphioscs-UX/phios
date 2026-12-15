import {resolveIChingSpecialUse} from '../interpretation-runtime/iching-special-use-r1.js';
import admittedKnowledge from '../../content/interpretation/symbolic/c5-owner-commercial-coordinate-addendum-v1.json';
import {createSymbolicReadingD1StoreV2} from '../symbolic-method-persistence/symbolic-reading-store-d1-v2.js';
import {normalizeVerifiedSymbolicAccountIdentity} from '../symbolic-method-persistence/symbolic-account-identity-v1.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from './commerce-crypto.js';
import {normalizeReportPresentation} from '../pws/commercial/report-successor-contract.js';
export const SYMBOLIC_ORDER_SNAPSHOT_VERSION='C5_SYMBOLIC_ORDER_SNAPSHOT_V1';
const methods={'COM-READING-TAROT-FULL':'TAROT','COM-READING-ICHING-FULL':'I_CHING'};
const fail=(code,status=422)=>{throw Object.assign(Error(code),{code,status});};
// Coverage is a refusal gate, never a checkout, publication or quality approval.
const admittedByCoordinate = new Map(admittedKnowledge.entries.map(entry => [entry.coordinate,entry]));
export function assertSymbolicPrepaymentSourceCoverage(method,projection,locale) {
 const locales = locale === undefined ? ['en','zh-Hans'] : [locale];
 if (locales.some(value => !['en','zh-Hans'].includes(value))) fail('SYMBOLIC_SOURCE_LOCALE_NOT_ADMITTED',403);
 let selections;
 if (method === 'TAROT') {
  if (!Array.isArray(projection?.cards) || projection.cards.length !== 3) fail('SYMBOLIC_SOURCE_READING_NOT_ADMITTED',403);
  selections = projection.cards.map(card => ({coordinate:card.cardId,orientation:card.orientation}));
 } else if (method === 'I_CHING') {
  const primary = projection?.primary?.hexagramId, moving = projection?.changingLines;
  if (!Array.isArray(moving) || new Set(moving).size !== moving.length ||
      moving.some(line => !Number.isInteger(line) || line < 1 || line > 6)) fail('SYMBOLIC_SOURCE_READING_NOT_ADMITTED',403);
  // Owner 2026-12-14 approved the named special rule; validate the exact immutable cast before coverage.
  if (moving.length === 6 && ['HEXAGRAM-01','HEXAGRAM-02'].includes(primary)) resolveIChingSpecialUse(projection);
  selections = [{coordinate:primary},...moving.map(line=>({coordinate:primary+':L'+line})),
   ...(moving.length ? [{coordinate:projection?.relating?.hexagramId}] : [])];
 } else fail('SYMBOLIC_SOURCE_READING_NOT_ADMITTED',403);
 for (const selection of selections) {
  const entry = admittedByCoordinate.get(selection.coordinate);
  if (!entry || locales.some(value => !entry.localeProjections?.[value]) ||
      (method === 'TAROT' && (selection.orientation !== 'UPRIGHT' ||
       (entry.c4Admission?.orientationScope && !entry.c4Admission.orientationScope.includes(selection.orientation))))) {
   fail('SYMBOLIC_SOURCE_READING_NOT_ADMITTED',403);
  }
 }
 return {covered:true,sourceReviewRevision:admittedKnowledge.sourceReviewRevision};
}
export async function requireSymbolicCheckoutBinding(context,productId,readingId,presentation){
 const method=methods[productId];if(!method)return null;
 const identity=normalizeVerifiedSymbolicAccountIdentity(context.data?.symbolicAccountIdentity);if(!identity)fail('ACCOUNT_REQUIRED',401);
 if(typeof readingId!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(readingId))fail('SYMBOLIC_SAVED_READING_REQUIRED');
 const row=await context.env.RUNTIME_DB.prepare('SELECT status FROM runtimes WHERE runtime_id=? AND user_id=?').bind(readingId,identity.userId).first();if(row?.status!=='active')fail('READING_NOT_FOUND',404);
 const record=await createSymbolicReadingD1StoreV2({db:context.env.RUNTIME_DB}).read({identity,readingId});
 if(!record||record.methodCode!==method)fail('SYMBOLIC_PRODUCT_READING_MISMATCH',403);
 if(record.reading.retention?.expiresAt&&Date.parse(record.reading.retention.expiresAt)<=Date.now())fail('READING_EXPIRED',410);
 assertSymbolicPrepaymentSourceCoverage(method,record.reading.projection,presentation?.reportLocale);
 if(presentation===undefined)return {readingId}; // Historical callers retain their original contract.
 const selected=normalizeReportPresentation(presentation);
 if(selected.reportLanguageMode!=='SINGLE')fail('SYMBOLIC_SINGLE_LANGUAGE_REQUIRED');
 const reading=record.reading;
 if(!reading.drawEvidence||!Object.keys(reading.drawEvidence).length||!reading.projection||!Object.keys(reading.projection).length)fail('SYMBOLIC_TRUSTED_EVIDENCE_REQUIRED');
 // Only immutable method evidence is bound. Editable notes and review state are not authority.
 const evidence={schemaVersion:reading.schemaVersion,methodCode:record.methodCode,question:reading.question,drawEvidence:reading.drawEvidence,projection:reading.projection,sourceVersions:reading.sourceVersions||{},readingIrProjection:reading.readingIrProjection||null,publicReadingView:reading.publicReadingView||null,contextConsent:reading.contextConsent||null};
 const snapshot={version:SYMBOLIC_ORDER_SNAPSHOT_VERSION,ownerAccountId:identity.userId,productId,readingId,artifactId:record.artifactId,reportPresentation:selected,evidenceDigest:await sha256Hex(canonicalJson(evidence)),retentionExpiresAt:reading.retention?.expiresAt||null};
 return {readingId,symbolicReadingSnapshot:{...snapshot,bindingDigest:await sha256Hex(canonicalJson(snapshot))}};
}
export async function requirePurchasedSymbolicReadingSnapshot(context,productId,snapshot){
 if(snapshot?.version!==SYMBOLIC_ORDER_SNAPSHOT_VERSION)fail('SYMBOLIC_ORDER_SNAPSHOT_REQUIRED',403);
 const current=await requireSymbolicCheckoutBinding(context,productId,snapshot.readingId,snapshot.reportPresentation);
 if(canonicalJson(current.symbolicReadingSnapshot)!==canonicalJson(snapshot))fail('SYMBOLIC_ORDER_SNAPSHOT_MISMATCH',403);
 return current.symbolicReadingSnapshot;
}
