import {createSymbolicReadingD1StoreV2} from '../symbolic-method-persistence/symbolic-reading-store-d1-v2.js';
import {normalizeVerifiedSymbolicAccountIdentity} from '../symbolic-method-persistence/symbolic-account-identity-v1.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from './commerce-crypto.js';
import {normalizeReportPresentation} from '../pws/commercial/report-successor-contract.js';
export const SYMBOLIC_ORDER_SNAPSHOT_VERSION='C5_SYMBOLIC_ORDER_SNAPSHOT_V1';
const methods={'COM-READING-TAROT-FULL':'TAROT','COM-READING-ICHING-FULL':'I_CHING'};
const fail=(code,status=422)=>{throw Object.assign(Error(code),{code,status});};
export async function requireSymbolicCheckoutBinding(context,productId,readingId,presentation){
 const method=methods[productId];if(!method)return null;
 const identity=normalizeVerifiedSymbolicAccountIdentity(context.data?.symbolicAccountIdentity);if(!identity)fail('ACCOUNT_REQUIRED',401);
 if(typeof readingId!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(readingId))fail('SYMBOLIC_SAVED_READING_REQUIRED');
 const row=await context.env.RUNTIME_DB.prepare('SELECT status FROM runtimes WHERE runtime_id=? AND user_id=?').bind(readingId,identity.userId).first();if(row?.status!=='active')fail('READING_NOT_FOUND',404);
 const record=await createSymbolicReadingD1StoreV2({db:context.env.RUNTIME_DB}).read({identity,readingId});
 if(!record||record.methodCode!==method)fail('SYMBOLIC_PRODUCT_READING_MISMATCH',403);
 if(record.reading.retention?.expiresAt&&Date.parse(record.reading.retention.expiresAt)<=Date.now())fail('READING_EXPIRED',410);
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
