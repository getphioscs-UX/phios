import {BATCHES,LOCALES} from './bazi-deep-manuscript-contract.js';
import {projectBaziBatchAuthority,buildPriorSectionSummary} from './bazi-deep-manuscript-batch-authority.js';
import {meterReportProviderUsage} from '../paid-report-transport.js';
import {BAZI_DEEP_MANUSCRIPT_PROMPT} from './bazi-deep-manuscript-prompt.js';
import {buildBaziManuscriptSchema} from './bazi-deep-manuscript-schema.js';
export function buildBaziProviderWire(request){return {model:request.model,store:false,reasoning:{effort:request.plan.reasoningEffort||'medium'},input:[{role:'system',content:request.systemPrompt},{role:'user',content:JSON.stringify(request.payload)}],text:{format:{type:'json_schema',name:'bazi_deep_manuscript',strict:true,schema:request.schema}},max_output_tokens:request.plan.plannedMaxOutputTokens};}
export function meterBaziProviderUsage(model,usage){
 const {rates}=baziPricingTier(model,usage?.input_tokens);
 const billed=model.pricing?.cacheWriteMultiplier!==undefined;
 return meterReportProviderUsage({budgetUsage:usage},{inputPricePerMillion:rates.input,cachedInputPricePerMillion:rates.cachedInput,outputPricePerMillion:rates.output,cacheWritesBilled:billed,cacheWriteTTL:'30m',cacheWriteInputPricePerMillion:rates.input*1.25,cacheWrite12hInputPricePerMillion:rates.input*2.5});
}
// No verified model-compatible tokenizer exists in this lane. The upper bound
// counts UTF-8 bytes (tokens cannot outnumber bytes in byte-level encodings).
// Include the actual schema and role envelope; reserve extra boundary tokens.
export function estimateBaziTokens(value){
 const text=typeof value==='string'?value:JSON.stringify(value);
 return new TextEncoder().encode(text).length;
}
export function baziPricingTier(model,inputTokens){
 const p=model.pricing;
 if(p)return {rates:inputTokens>p.longContextInputThresholdTokens?p.long:p.short,state:inputTokens>p.longContextInputThresholdTokens?'LONG_CONTEXT_PRICING':'SHORT_CONTEXT_PRICING'};
 return {rates:{input:model.inputPricePerMillion,cachedInput:model.cachedInputPricePerMillion,output:model.outputPricePerMillion},state:'INJECTED_FIXTURE_PRICING'};
}
export function baziTokenCost(model,{inputTokens,cachedInputTokens=0,outputTokens}){
 const {rates}=baziPricingTier(model,inputTokens);
 if(!rates||Object.values(rates).some(x=>!Number.isFinite(x)||x<0)||cachedInputTokens<0||cachedInputTokens>inputTokens)throw Error('BDM_PRICING_REQUIRED');
 return ((inputTokens-cachedInputTokens)*rates.input+cachedInputTokens*rates.cachedInput+outputTokens*rates.output)/1e6;
}
export function planBaziDeepManuscriptOutputBudget({authority,priorSummary='',units,history={},model,policy={},semanticAnchor=null}){
 const payload={authority,priorSummary,requestedUnits:units,...(semanticAnchor?{semanticAnchor}:{})};
 const density=history.acceptedTokensPerLocale||policy.expectedTokensPerLocale;
 if(!Number.isFinite(density)||density<=0||!model||!Number.isFinite(model.maxOutputTokens)||!Number.isFinite(model.contextTokens))throw Error('BDM_MODEL_CONSTRAINTS_AND_DENSITY_REQUIRED');
 const override=policy.batchOverrides?.[authority.batchId]||{};
 const historicalVisibleTargetTokens=units.reduce((n,u)=>n+(history.historicalUnitTokens?.[u.sectionId+'/'+u.locale]||history.unitOutputTokens?.[u.sectionId+'/'+u.locale]||density),0);
 const expectedOutputTokens=Math.ceil(units.reduce((n,u)=>n+(history.unitOutputTokens?.[u.sectionId+'/'+u.locale]||density),0));
 const reasoningReserveTokens=Math.max(policy.reasoningReserveTokens||25000,override.reasoningReserveTokens||0);
 const structuredOutputReserveTokens=policy.structuredOutputReserveTokens||600;
 const safetyFactor=Math.max(override.safetyFactor||policy.safetyFactor||1.2,history.outputUtilizationRatio>.85?1.3:1);
 const generatedBase=expectedOutputTokens+reasoningReserveTokens+structuredOutputReserveTokens;
 const plannedMaxOutputTokens=Math.ceil(generatedBase*safetyFactor);
 const wire=buildBaziProviderWire({model:model.modelId,systemPrompt:BAZI_DEEP_MANUSCRIPT_PROMPT,payload,schema:buildBaziManuscriptSchema(units),plan:{reasoningEffort:policy.reasoningEffort||'medium',plannedMaxOutputTokens}});
 const plannedInputTokens=estimateBaziTokens(JSON.stringify(wire))+4096;
 const projectedContextUse=plannedInputTokens+plannedMaxOutputTokens;
 const outputRatio=plannedMaxOutputTokens/model.maxOutputTokens,contextRatio=projectedContextUse/model.contextTokens;
 const limits=policy.capacityThresholds||{nearLimitRatio:.85,elevatedOutputRatio:.5};
 const capacityAdmission=outputRatio>1||contextRatio>1?'UNSAFE':Math.max(outputRatio,contextRatio)>=limits.nearLimitRatio?'NEAR_LIMIT':outputRatio>=limits.elevatedOutputRatio?'SAFE_WITH_ELEVATED_HEADROOM':'SAFE';
 const allowed=['SAFE','SAFE_WITH_ELEVATED_HEADROOM'].includes(capacityAdmission);
 const expectedGeneratedTokens=generatedBase; // conservative expectation pending live telemetry; reserve is not measured usage
 const expectedCost=baziTokenCost(model,{inputTokens:plannedInputTokens,outputTokens:expectedGeneratedTokens});
 const {rates}=baziPricingTier(model,plannedInputTokens);
 const configuredWorstCaseCost=Math.ceil(plannedInputTokens*rates.input*1.25+plannedMaxOutputTokens*rates.output)/1e6;
 const costWarning=Number.isFinite(policy.costTiers?.normalCostTarget)&&expectedCost>policy.costTiers.normalCostTarget;
 return {reasoningEffort:policy.reasoningEffort||'medium',model:model.modelId,authorityInputChars:JSON.stringify(authority).length,estimatedInputTokens:plannedInputTokens,plannedInputTokens,historicalVisibleTargetTokens,netUniqueVisibleTargetTokens:expectedOutputTokens,expectedVisibleTokens:expectedOutputTokens,expectedOutputTokens,reasoningReserveTokens,structuredOutputReserveTokens,safetyFactor,generatedBase,expectedGeneratedTokens,expectedGeneratedAssumption:'Visible target + full reasoning and structure reserve; not measured billed usage',plannedMaxOutputTokens,safetyHeadroom:plannedMaxOutputTokens-expectedOutputTokens,modelMaxOutputTokens:model.maxOutputTokens,contextWindowTokens:model.contextTokens,projectedContextUse,capacityAdmission,truncationRisk:capacityAdmission==='UNSAFE'?'HIGH':capacityAdmission==='NEAR_LIMIT'?'MEDIUM':'LOW',allowed,reason:capacityAdmission==='UNSAFE'?'BATCH_TOO_LARGE_FOR_3_CALL_PLAN':capacityAdmission==='NEAR_LIMIT'?'THREE_CALL_CAPACITY_REVIEW_REQUIRED':null,expectedCost,estimatedCost:expectedCost,configuredWorstCaseCost,configuredWorstCaseOutputCost:baziTokenCost(model,{inputTokens:0,outputTokens:plannedMaxOutputTokens}),costWarning,costState:costWarning?'HIGH':'WITHIN_CONFIGURED_TARGET_OR_UNSET',pricingState:baziPricingTier(model,plannedInputTokens).state,authoritySizeAuditRequired:baziPricingTier(model,plannedInputTokens).state==='LONG_CONTEXT_PRICING',estimationMethod:'FULL_PROVIDER_WIRE_UTF8_PLUS_4096_ALL_30M_WRITE',estimator:'Conservative UTF-8 byte upper bound including actual prompt, schema and payload; 4096 boundary tokens; all input at 30m write tariff',TOKEN_ESTIMATE_CONFIDENCE:'CONSERVATIVE',constraintsVerified:model.constraintsVerified===true,pricingVerified:model.pricingVerified===true};
}

// Same original authority, summary, schema and planner as the paid producer.
// This creates no store, reservation, entitlement or Provider request.
export function planBaziNormalProductionRequests({pack,model,policy,history={}}){
 return BATCHES.map(b=>{const units=b.sectionIds.flatMap(sectionId=>LOCALES.map(locale=>({sectionId,locale}))),authority=projectBaziBatchAuthority(pack,b.batchId),priorSummary=buildPriorSectionSummary(pack,b.batchId),plan=planBaziDeepManuscriptOutputBudget({authority,priorSummary,units,history,model,policy});
 const wire=buildBaziProviderWire({model:model.modelId,systemPrompt:BAZI_DEEP_MANUSCRIPT_PROMPT,payload:{authority,priorSummary,requestedUnits:units},schema:buildBaziManuscriptSchema(units),plan});return{batchId:b.batchId,units,plan,serializedWire:JSON.stringify(wire)};});
}
