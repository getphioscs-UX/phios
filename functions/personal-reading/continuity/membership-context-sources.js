import {resolveCodex3PublicAnswer} from '../../customer-projection/codex3-public-answer.js';
import {parseWorldQuestion} from '../../../assets/js/pages/civilization-atlas/world-journey-state-r3.js';
import {personIdentity} from '../../account/canonical-person-store.js';
import {openOwnedMethodReport} from '../../account/method-report-delivery.js';
import {readReportQuestionHistory} from '../../account/report-followup-store.js';

const fail=(code,status)=>{throw Object.assign(new Error(code),{code,status});};

export async function readMembershipCountryBoundary(context,{question,locale='zh-Hans',countryCode}) {
  if (!/^[A-Z]{3}$/.test(countryCode||'') || typeof question!=='string' || !question.trim() ||
      question.length>500 || !['en','zh-Hans'].includes(locale)) fail('COUNTRY_ASK_SELECTION_INVALID',400);
  const parsed=parseWorldQuestion(question,{locale});
  if(parsed?.resolvedCountryCode!==countryCode||parsed.requestedCompany||
      parsed.requestedComparison?.some(code=>code!==countryCode)) fail('COUNTRY_ASK_SCOPE_NOT_RESOLVED',422);
  const result=await resolveCodex3PublicAnswer({question,locale,env:context.env,origin:new URL(context.request.url).origin});
  if(result?.view?.state==='SERVICE_FAILURE')fail('COUNTRY_ASK_SOURCE_UNAVAILABLE',503);
  const source=result?.sourceBinding;
  if (source?.country!==countryCode || source.comparisonCountries?.some(code=>code!==countryCode)) {
    fail('COUNTRY_ASK_SCOPE_NOT_RESOLVED',422);
  }
  const details={countryCode,
    sourceVersion:source.sourceVersion||null,publicationStatus:source.publicationStatus||null,
    requestedMeasure:source.requestedMeasure||null,requestedYear:source.requestedYear||null,
    requestedPeriod:source.requestedPeriod||null};
  if(['PUBLIC_SOURCE_REVIEW_PENDING','PUBLIC_COUNTRY_SCENARIO_BOUNDARY'].includes(result.mode)){
    return {...details,state:'COUNTRY_NUMERICAL_SOURCE_NOT_ADMITTED',answer:'Unknown'};
  }
  if(result.mode==='PUBLIC_SOURCE_FACT'&&['SUFFICIENT','PARTIAL'].includes(result.view?.state)&&
      typeof result.view.answer?.text==='string'&&result.view.answer.text.trim()){
    return {...details,state:'USE_EXISTING_PUBLIC_COUNTRY_ANSWER',answer:result.view.answer.text,
      sources:result.view.basedOn?.sources||[]};
  }
  fail('COUNTRY_ASK_SOURCE_UNAVAILABLE',503);
}

export async function readMembershipReportQuestionRoute(context,{reportId,expectedSourceVersion}) {
  if (typeof reportId!=='string'||!/^[-a-zA-Z0-9_]{1,160}$/.test(reportId) ||
      typeof expectedSourceVersion!=='string'||!expectedSourceVersion||expectedSourceVersion.length>200) {
    fail('REPORT_ASK_SELECTION_INVALID',400);
  }
  const ownerAccountId=personIdentity(context).userId;
  const {candidate}=await openOwnedMethodReport(context,reportId);
  if (candidate?.customerId!==ownerAccountId) fail('REPORT_UNAVAILABLE',404);
  const sourceVersion=candidate.snapshot?.semanticSnapshotId;
  if (!sourceVersion||sourceVersion!==expectedSourceVersion) fail('REPORT_ASK_SOURCE_CHANGED',409);
  const history=await readReportQuestionHistory(context.env,{ownerAccountId,reportId});
  if(history.grant.snapshot_id!==sourceVersion)fail('REPORT_ASK_GRANT_SOURCE_CHANGED',409);
  return {reportId,sourceVersion,includedRemaining:history.includedRemaining,
    state:history.includedRemaining>0?'USE_EXISTING_REPORT_QUESTIONS':'REPORT_QUESTIONS_EXHAUSTED',
    reportQuestionsEndpoint:'/api/account-report-questions'};
}
