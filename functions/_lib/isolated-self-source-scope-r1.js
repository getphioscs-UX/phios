import {buildC3SelfBindingD1Batch,C3_SELF_BINDING_D1_SQL} from '../personal-family/c3-self-source-binding-service-r1.js';
// Root supplies this capability only to the trusted service after native authentication.
export function isolatedSelfSourceCapability(db,actor,accessExpiry){
 const deny=()=>{throw Object.assign(Error('ISOLATED_SELF_PLAN_DENIED'),{status:403});};
 const commit=async plan=>{
  if(!actor?.verified||!actor.authenticated||!actor.userId||plan?.actorId!==actor.userId||plan.schemaVersion!=='C3_SELF_BINDING_FINITE_WRITE_PLAN_R1'||!['CREATE_PERSONAL_SELF','select','replace','withdraw'].includes(plan.action)||!Array.isArray(plan.guards)||!Array.isArray(plan.writes)||plan.guards.length>30||plan.writes.length>12||accessExpiry*1000<=Date.now())return deny();
  const batch=buildC3SelfBindingD1Batch(plan),lease={statementId:'ASSERT_CLOCK',params:[accessExpiry*1000,accessExpiry*1000]};
  batch.unshift(lease);batch.push(lease);if(batch.length>100)return deny();
  const statements=batch.map(({statementId,params})=>{
   if(!Object.hasOwn(C3_SELF_BINDING_D1_SQL,statementId)||!Array.isArray(params)||params.length>20||params.some(v=>v!==null&&!['string','number'].includes(typeof v)))return deny();
   return db.prepare(C3_SELF_BINDING_D1_SQL[statementId]).bind(...params);
  });
  const results=await db.batch(statements);
  if(!Array.isArray(results)||results.length!==statements.length||results.some(r=>r.success===false))throw Object.assign(Error('ISOLATED_SELF_COMMIT_FAILED'),{status:409});
  return {committed:true,subjectId:plan.subjectId,version:plan.newVersion,payloadDigest:plan.payloadDigest};
 };
 return Object.freeze({createPersonalSelfSubject:commit,commitSelfSourceBinding:commit});
}
