import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolveAstSubjectD12LayoutR6} from './ast-full-subject-publisher-r33.mjs';
import {personIdentity,loadCanonicalPersonSubject} from '../../functions/account/canonical-person-store.js';
import {sha256Stable} from '../../functions/interpretation-runtime/mir7-utils.js';
import {createAstR6ServerInstanceR1} from '../../functions/ast-full-production/ast-r6-server-instance-r1.js';
import {assertQaReportPaidJobAdmission} from '../../functions/report-delivery/qa-report-purchase-scope-r1.js';

const hash=b=>createHash('sha256').update(b).digest('hex');
const HEX=/^[a-f0-9]{64}$/,HEAD=/^[a-f0-9]{40}$/;
const names=['PTRC repository validation','Figure Story Deck R1 validation','Four-perspective isolated acceptance','Free and Country admission boundaries'];
const requiredSourcePaths=['scripts/lib/ast-r6-server-owner-readers-r1.mjs','scripts/lib/ast-full-subject-publisher-r33.mjs','scripts/lib/ast-subject-figure-layout-r33.mjs','functions/ast-full-production/ast-r6-server-instance-r1.js','functions/ast-full-production/ast-paid-six-batch-executor-r6.js','functions/ast-full-production/ast-paid-publication-source-r6.js','functions/report-delivery/ast-r6-authoring-phase-adapter.js','functions/report-delivery/paid-report-readiness.js','functions/report-delivery/paid-report-delivery-core.js'];
const fail=c=>{throw Object.assign(Error(c),{code:c,status:409});};
function relative(p){if(typeof p!=='string'||!p||!/^\w[\w./-]*$/.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'))fail('AST_R6_OWNER_SOURCE_PATH_INVALID');return p;}
function under(root,p){const resolved=fs.realpathSync(path.join(root,relative(p))),rel=path.relative(root,resolved);if(rel.startsWith('..')||path.isAbsolute(rel))fail('AST_R6_OWNER_SOURCE_PATH_ESCAPE');return resolved;}
function pinned(pin){if(typeof pin?.path!=='string'||!HEX.test(pin.sha256||''))fail('AST_R6_OWNER_FILE_PIN_REQUIRED');const bytes=fs.readFileSync(pin.path);if(hash(bytes)!==pin.sha256)fail('AST_R6_OWNER_FILE_CHANGED');return {bytes,json:()=>JSON.parse(bytes.toString('utf8'))};}

// Node-only owner readers. These consume original records and perform no
// Provider call, monetary reservation, Worker startup, deployment or approval.
// Configuration is installed by C4 server code, never copied from a request.
export function createAstR6OriginalOwnerReadersR1({sourceRoot,gitRoot,expectedHead,sourceSet,sourceSetSHA256,ciReceipt,layoutApproval,publicationPaths}={}){
 if(!sourceRoot||!gitRoot||!HEAD.test(expectedHead||'')||!Array.isArray(sourceSet)||!sourceSet.length||!HEX.test(sourceSetSHA256||''))fail('AST_R6_OWNER_HEAD_SOURCESET_REQUIRED');
 const root=fs.realpathSync(sourceRoot),repo=fs.realpathSync(gitRoot);
 const rows=sourceSet.map(x=>({path:relative(x.path),sha256:x.sha256})).sort((a,b)=>a.path.localeCompare(b.path,'en'));
 if(rows.some(x=>!HEX.test(x.sha256||''))||new Set(rows.map(x=>x.path)).size!==rows.length||hash(JSON.stringify(rows))!==sourceSetSHA256)fail('AST_R6_OWNER_SOURCESET_DIGEST_MISMATCH');
 if(requiredSourcePaths.some(p=>!rows.some(x=>x.path===p)))fail('AST_R6_OWNER_SOURCESET_INCOMPLETE');
 const pins=Object.freeze({ciReceipt:structuredClone(ciReceipt),layoutApproval:structuredClone(layoutApproval)});
 const publication=Object.freeze(structuredClone(publicationPaths||{}));
 function sourceBytes(relativePath){const row=rows.find(x=>x.path===relativePath);if(!row)fail('AST_R6_PUBLICATION_DEPENDENCY_NOT_IN_SOURCESET');const bytes=fs.readFileSync(under(root,row.path));if(hash(bytes)!==row.sha256)fail('AST_R6_CURRENT_SOURCE_DRIFT');return bytes;}
 function verifySources(){
  // Git reads prove that these exact bytes belong to the CI Head, even when
  // the receiver's own Git HEAD is a different historical checkout.
  let commit;try{commit=execFileSync('git',['-C',repo,'rev-parse',expectedHead+'^{commit}'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}).trim();}catch{fail('AST_R6_CI_HEAD_COMMIT_UNAVAILABLE');}
  if(commit!==expectedHead)fail('AST_R6_CI_HEAD_COMMIT_MISMATCH');
  for(const row of rows){
   if(hash(fs.readFileSync(under(root,row.path)))!==row.sha256)fail('AST_R6_CURRENT_SOURCE_DRIFT');
   let committed;try{committed=execFileSync('git',['-C',repo,'show',expectedHead+':'+row.path,'--'],{windowsHide:true,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});}catch{fail('AST_R6_SOURCE_NOT_IN_CI_HEAD');}
   if(hash(committed)!==row.sha256)fail('AST_R6_SOURCE_NOT_IN_CI_HEAD');
  }
 }
 async function readFullCi(){
  const raw=pinned(pins.ciReceipt),record=raw.json();
  if(record.head!==expectedHead||record.status!=='SAME_HEAD_REMOTE_4_OF_4_SUCCESS'||!Array.isArray(record.runs)||record.runs.length!==4||names.some(n=>record.runs.filter(r=>r.name===n&&r.conclusion==='success'&&Number.isSafeInteger(r.id)&&r.id>0).length!==1)||new Set(record.runs.map(r=>r.id)).size!==4)fail('AST_R6_ORIGINAL_SAME_HEAD_FULL_CI_REQUIRED');
  verifySources();
  if(!Array.isArray(record.wireSha256)){
   // Original C4 receipt has no embedded wires. Use only the separately pinned
   // original Owner freeze, never infer identities from a newer build.
   if(!publication.wireManifest)fail('AST_R6_ORIGINAL_WIRE_MANIFEST_PIN_REQUIRED');
  }
  const wireManifest=publication.wireManifest?pinned(publication.wireManifest).json():null;
  const wireSha256=record.wireSha256||wireManifest?.requests?.filter(x=>x.method==='AST').map(x=>x.requestSHA256);
  if(!Array.isArray(wireSha256)||wireSha256.length!==6||wireSha256.some(x=>!HEX.test(x)))fail('AST_R6_ORIGINAL_SIX_WIRE_IDENTITIES_REQUIRED');
  return {finalHead:expectedHead,fullCiReceiptDigest:hash(raw.bytes),sourceSetSHA256,evidenceRef:pins.ciReceipt.path,wireSha256,checks:record.runs.map(r=>({name:r.name,runId:r.id,headSha:expectedHead,conclusion:r.conclusion}))};
 }
 async function current(context,binding){
  let owner;
  if(context.data?.qaReportPaidJobAdmission!==undefined){
   if(context.data.symbolicAccountIdentity)fail('AST_R6_ORIGINAL_OWNER_ACCOUNT_REQUIRED');
   const grant=assertQaReportPaidJobAdmission(context.data.qaReportPaidJobAdmission,{env:context.env,job:context.data.qaReportPaidJob});
   if(['ownerAccountId','personId','personVersion','inputDigest','authorityDigest','packDigest','preparedDigest','preparedKey'].some(k=>grant[k]!==binding?.[k])||grant.sourceDigest!==binding.sourceDigest||grant.publicationPreflightDigest!==binding.publicationPreflightDigest||grant.methodCode!=='AST'||grant.productId!=='COM-REPORT-ASTROLOGY-FULL')fail('AST_R6_ORIGINAL_SIGNED_JOB_SOURCE_REQUIRED');
   const ci=await readFullCi();if(grant.finalHead!==ci.finalHead||grant.fullCiReceiptDigest!==ci.fullCiReceiptDigest||JSON.stringify(grant.wireSha256)!==JSON.stringify(ci.wireSha256))fail('AST_R6_ORIGINAL_SIGNED_JOB_CI_REQUIRED');owner=grant.ownerAccountId;
  }else owner=personIdentity(context).userId;
  if(owner!==binding?.ownerAccountId)fail('AST_R6_ORIGINAL_OWNER_ACCOUNT_REQUIRED');
  const subject=await loadCanonicalPersonSubject(context.env,binding.ownerAccountId,binding.personId);
  if(subject.personVersion!==binding.personVersion||await sha256Stable(subject.canonicalBirthInput)!==binding.inputDigest)fail('AST_R6_ORIGINAL_OWNER_SUBJECT_CHANGED');return subject;
 }
 function figures(){return {figureManifest:JSON.parse(sourceBytes(publication.figureManifest).toString('utf8')),profile:JSON.parse(sourceBytes(publication.frozenProfile).toString('utf8'))};}
 async function preflightOriginalNodeLayout(context,{prepared,binding,ci}={}){
  await current(context,binding);const actualCi=await readFullCi();
  if(ci?.finalHead!==actualCi.finalHead||ci.fullCiReceiptDigest!==actualCi.fullCiReceiptDigest)fail('AST_R6_LAYOUT_CI_BINDING_MISMATCH');
  if(!prepared?.calculation||!prepared.diagramData||prepared.subjectBinding?.personId!==binding.personId||prepared.subjectBinding?.inputDigest!==binding.inputDigest||prepared.authorityDigest!==binding.authorityDigest)fail('AST_R6_ORIGINAL_PREPARED_LAYOUT_SOURCE_REQUIRED');
  const calculationDigest=hash(JSON.stringify(prepared.calculation));
  const data={...prepared.diagramData,sourceDigests:{...prepared.diagramData.sourceDigests,canonicalProjectionDigest:calculationDigest}};
  const record=pinned(pins.layoutApproval).json(),{figureManifest,profile}=figures();
  // Original renderer paths are relative to the original source root. Never
  // mutate process.cwd globally in a shared server to make a wrong root work.
  if(fs.realpathSync(process.cwd())!==root)fail('AST_R6_ORIGINAL_PUBLISHER_WORKING_DIRECTORY_REQUIRED');
  const result=await resolveAstSubjectD12LayoutR6({data,subject:{personId:binding.personId,inputDigest:binding.inputDigest,calculationDigest},figureManifest,profile,layoutGeometry:record.geometryOptions,layoutSignoff:async()=>record});
  if(!result.layoutApproval?.approvalRef)fail('AST_R6_ORIGINAL_LAYOUT_OWNER_APPROVAL_REQUIRED');
  return {...result.expectedSignoff,approvalRef:result.layoutApproval.approvalRef,ownerRecordSHA256:pins.layoutApproval.sha256};
 }
 async function readPublicationInputs(context,{job,binding}={}){
  const subject=await current(context,binding);await readFullCi();
  if(job?.ownerAccountId!==binding.ownerAccountId||job.personId!==binding.personId||job.inputDigest!==binding.inputDigest)fail('AST_R6_PUBLICATION_JOB_SUBJECT_MISMATCH');
  const blueprintBytes=sourceBytes(publication.blueprint).toString('utf8'),visualManifestBytes=sourceBytes(publication.figureManifest).toString('utf8');
  return {blueprintBytes,visualManifestBytes,profile:JSON.parse(blueprintBytes),visualRegistry:JSON.parse(sourceBytes(publication.visualRegistry).toString('utf8')),diagramRegistry:JSON.parse(sourceBytes(publication.diagramRegistry).toString('utf8')),customerDisplay:{name:subject.person.displayName,birth:subject.canonicalBirthInput.birthDate}};
 }
 return Object.freeze({readFullCi,preflightOriginalNodeLayout,readPublicationInputs,
  unavailableOriginalCapabilities:Object.freeze(['readExecutionApproval','readModelProfile','readFollowupContract','loadOriginalPublisherSource','assertPublicationAdmission','nativeOwner.compile/render/release/reconcile/verifyDelivered']),
  scope:'READ_ORIGINAL_CI_LAYOUT_AND_PUBLICATION_DEPENDENCIES_ONLY_NOT_EXECUTION_OR_BODY_APPROVAL'});
}

// Concrete composition with the already-received server/phase/executor. This
// is only a Node owner's installation entry; it never mutates shared Registry
// and never runs a job. Missing original capabilities stop before return.
export async function assembleAstR6OriginalNodeServerR1({readerConfiguration,publicationVersion,frozenBinding,context,originalOwnerReaders={},nativeOwner={}}={}){
 const readers=createAstR6OriginalOwnerReadersR1(readerConfiguration);
 const instance=createAstR6ServerInstanceR1({publicationVersion,frozenBinding,readers:{...originalOwnerReaders,readFullCi:readers.readFullCi,preflightOriginalNodeLayout:readers.preflightOriginalNodeLayout,readPublicationInputs:readers.readPublicationInputs},nativeOwner});
 // All checks here are original metadata/SQL/private reads. No issue/execute,
 // shared core work(), Provider request or monetary reservation is invoked.
 await instance.preflight(context);
 return Object.freeze({instance,adapter:instance.adapterForContext(context),scope:'PRECHECKED_NODE_INSTANCE_NOT_REGISTRY_MOUNT_OR_DELIVERY_ACCEPTANCE'});
}
