import registry from '../../content/interpretation/symbolic/c5-iching-special-use-v1.json';
const fail=()=>{throw Object.assign(Error('SYMBOLIC_SPECIAL_USE_EVIDENCE_MISMATCH'),{code:'SYMBOLIC_SPECIAL_USE_EVIDENCE_MISMATCH',status:403});};
export function resolveIChingSpecialUse(projection,evidence){
 if(!['HEXAGRAM-01','HEXAGRAM-02'].includes(projection?.primary?.hexagramId)||projection?.changingLines?.length!==6)return null;
 const rule=registry.units.find(x=>x.primary===projection.primary.hexagramId);
 const lines=projection.lines;
 if(JSON.stringify(projection.changingLines)!=='[1,2,3,4,5,6]'||projection.relating?.hexagramId!==rule.relating||
    !Array.isArray(lines)||lines.length!==6||lines.some((x,i)=>x.position!==i+1||x.lineValue!==rule.rawValue||x.changing!==true)||
    evidence&&JSON.stringify(evidence.sixLines)!==JSON.stringify(lines))fail();
 return {...rule,ruleVersion:registry.schemaVersion,ownerDecision:registry.ownerDecision};
}
export function applyIChingSpecialUse(pack){
 const rule=pack.method==='I_CHING'?resolveIChingSpecialUse(pack.confirmedProjection,pack.confirmedEvidence):null;
 if(!rule)return pack;
 if(!rule.locales[pack.language])fail();
 pack.specialUseRule={coordinate:rule.coordinate,reference:rule.reference,version:rule.ruleVersion,ownerDecision:rule.ownerDecision,
  principalInterpretation:true,ordinarySixLinesIndependentConclusions:false,source:registry.ruleSource};
 for(const u of pack.sourceUnits)if(u.linePosition){u.interpretiveRole='STRUCTURAL_TRACE_NOT_INDEPENDENT_PRINCIPAL_CONCLUSION';delete u.ownerCommercialKnowledge;}
 pack.sourceUnits.push({evidenceRef:rule.reference,role:'SPECIAL_USE',sourceText:rule.sourceText,sourceId:'ZHOUYI_ANCIENT_SPECIAL_USE',
  provenance:{sourceUrl:rule.sourceUrl,locator:rule.sourceLocator,witnessSha256:rule.sourceWitnessSha256,ruleSource:registry.ruleSource},
  ownerCommercialKnowledge:{coordinate:rule.coordinate,reference:rule.reference,symbolicMeaning:rule.locales[pack.language],ruleVersion:rule.ruleVersion}});
 return pack;
}
export function symbolicChangingInterpretationKeys(snapshot){
 if(!snapshot.specialUseRule)return(snapshot.confirmedProjection.changingLines||[]).map(n=>'LINE_'+n);
 const r=resolveIChingSpecialUse(snapshot.confirmedProjection,snapshot.confirmedEvidence);
 if(!r||r.coordinate!==snapshot.specialUseRule.coordinate||!snapshot.sourceUnits.some(u=>u.evidenceRef===r.reference))fail();
 return[r.coordinate];
}
