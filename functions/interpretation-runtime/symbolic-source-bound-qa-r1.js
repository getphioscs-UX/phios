import pins from './symbolic-source-bound-qa-pins-r1.js';
import tarot from '../../content/interpretation/tarot/corpus/tarot-waite-editorial-paraphrase-corpus-v1.json';
import depth from '../../content/interpretation/iching/corpus/iching-depth-admitted-editorial-corpus-v2.json';
import canonical from '../../content/interpretation/iching/corpus/iching-public-domain-canonical-corpus-v2.json';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';

const same = (a,b) => canonicalJson(a) === canonicalJson(b);
const fail = () => {throw Object.assign(Error('C5_QA_BASELINE_SOURCE_MISMATCH'),{code:'C5_QA_BASELINE_SOURCE_MISMATCH',status:403});};
const tarotByCard = new Map(tarot.entries.map(entry=>[entry.cardId,entry]));
const depthByClaim = new Map(depth.entries.map(entry=>[entry.sourceBindings.sourceClaimRefs[0],entry]));
const canonById = new Map(canonical.entries.map(entry=>[entry.claimId,entry]));
const warnings = new Set([
  '候选解释尚未完成人工来源与双语审核，不得进入公共客户输出。',
  '候选逐爻解释尚未完成人工来源与双语审核，不得进入公共客户输出。',
  'This candidate has not completed human source and bilingual review and cannot enter public customer output.',
  'This line candidate has not completed human source and bilingual review and cannot enter public customer output.'
]);
function depthContent(content) {
  return {...content,misreadingWarnings:content.misreadingWarnings.filter(warning=>!warnings.has(warning))};
}
function tarotUnits(pack) {
  const cards=pack.confirmedProjection.cards;
  if (!cards?.length || pack.sourceUnits.length!==cards.length) fail();
  return cards.map((card,index)=>{
    const entry=tarotByCard.get(card.cardId);
    const unit=pack.sourceUnits[index];
    const text={en:entry?.paraphraseEn,zhHans:entry?.paraphraseZhHans};
    if (entry?.sourceId!=='TAR-SRC-WAITE-PKT-1910' || card.orientation!=='UPRIGHT' ||
        unit.evidenceRef!==card.cardId || unit.orientation!==card.orientation ||
        unit.position?.positionId!==card.position?.positionId || unit.position?.order!==card.position?.order || !same(unit.sourceText,text)) fail();
    const {positionPrompt:_ignored,...trusted}=unit;
    return {...trusted,sourceLens:{en:entry.lensLabelEn,zhHans:entry.lensLabelZhHans},sourceId:entry.sourceId};
  });
}
function ichingUnits(pack) {
  const {primary,changingLines,relating}=pack.confirmedProjection;
  const expectedDepth=new Set([primary.hexagramId,...changingLines.map(p=>primary.hexagramId+':L'+p)]);
  if (expectedDepth.has('HEXAGRAM-48:L6')) fail();
  const expectedClaims=new Map([
    [primary.hexagramId,'PRIMARY'],...(changingLines.length?[[relating.hexagramId,'RELATING']]:[])
  ]);
  const seenDepth=new Set(), seenClaims=new Set();
  const units=pack.sourceUnits.map(unit=>{
    if (unit.content) {
      const entry=depthByClaim.get(unit.sourceBindings?.sourceClaimRefs?.[0]);
      const content=entry?.localeProjections[pack.language];
      const coordinate=entry?.hexagramId+(entry?.linePosition?':L'+entry.linePosition:'');
      if (!content || !expectedDepth.has(coordinate) || seenDepth.has(coordinate) || coordinate!==unit.evidenceRef ||
          !same(entry.sourceBindings.sourceClaimRefs,unit.sourceBindings.sourceClaimRefs) ||
          !same(entry.sourceBindings.sourceIds,unit.sourceBindings.sourceIds) ||
          !same(depthContent(content),depthContent(unit.content))) fail();
      seenDepth.add(coordinate);
      return {...unit,content:depthContent(content)};
    }
    const entry=canonById.get(unit.evidenceRef);
    const key=unit.role+':'+unit.evidenceRef;
    if (entry?.sourceId!=='ICH-SRC-ZHOUYI-ANCIENT-CN-WITNESS-25501' ||
        unit.sourceId!==entry.sourceId || unit.hexagramId!==entry.hexagramId || unit.sourceText!==entry.claim ||
        (entry.linePosition??null)!==(unit.linePosition??null) || seenClaims.has(key)) fail();
    if (unit.linePosition ? unit.role!=='PRIMARY' || !expectedDepth.has(entry.hexagramId+':L'+unit.linePosition)
      : expectedClaims.get(unit.hexagramId)!==unit.role) fail();
    seenClaims.add(key);
    return {...unit,provenance:entry.provenance};
  });
  if (seenDepth.size!==expectedDepth.size || seenClaims.size!==expectedDepth.size+Number(changingLines.length>0)) fail();
  return units;
}
export async function prepareBaselineQaPack(pack) {
  const sourceUnits=pack.method==='TAROT'?tarotUnits(pack):ichingUnits(pack);
  const sources=pins[pack.method];
  const sourceUse={scope:'QA_SOURCE_BOUND_REFERENCE_ONLY',publicationAllowed:false,providerExecutionAuthorized:false,
    sources, digest:await sha256Hex(canonicalJson({sources,sourceUnits}))};
  return {pack:{...pack,sourceUnits},sourceUse};
}


