
export const SYMBOLIC_INTAKE_VERSION = 'SYMBOLIC-READING-INTAKE-v1';
export const SYMBOLIC_INTAKE_FIELDS = ['situation','people','events','choices','constraints','concern','deadline'];
export const SYMBOLIC_INTAKE_TOPICS = ['WORK','RELATIONSHIP','FAMILY','BUSINESS','FINANCIAL_PRESSURE','DIRECTION'];
const unavailable = new Set(['unknown','not decided','not applicable','未知','尚未决定','不适用']);
const meaningful = text => !!text && !unavailable.has(text.toLowerCase()) && /[\p{L}\p{N}]/u.test(text);

export function normalizeSymbolicIntake(input, expectedQuestion) {
  const fail = (field) => {throw Object.assign(new TypeError('SYMBOLIC_INTAKE_INVALID'),{field});};
  const text = (value, field, limit = 800) => {
    if (typeof value !== 'string') fail(field);
    const result = value.normalize('NFKC').trim();
    if (result.length > limit) fail(field);
    return result;
  };
  if (input?.version !== SYMBOLIC_INTAKE_VERSION || input.confirmed !== true || input.privacyConsent !== true) fail('confirmation');
  if (!SYMBOLIC_INTAKE_TOPICS.includes(input.topic)) fail('topic');
  if (!['en','zh-Hans'].includes(input.locale)) fail('locale');
  const originalQuestion = typeof input.originalQuestion === 'string' ? input.originalQuestion : '';
  if(originalQuestion.length > 800) fail('originalQuestion');
  const confirmedQuestion = text(input.confirmedQuestion,'confirmedQuestion');
  if (!meaningful(originalQuestion) || originalQuestion.length < 6) fail('originalQuestion');
  if (!meaningful(confirmedQuestion) || confirmedQuestion.length < 6 ||
      (expectedQuestion !== undefined && text(expectedQuestion,'confirmedQuestion') !== confirmedQuestion)) fail('confirmedQuestion');
  const fields = Object.fromEntries(SYMBOLIC_INTAKE_FIELDS.map(field => [field,text(input.fields?.[field] ?? '',field)]));
  if (!['situation','events','choices','constraints'].some(field=>meaningful(fields[field]))) fail('situation');
  if (!meaningful(fields.concern)) fail('concern');
  return Object.freeze({
    version:SYMBOLIC_INTAKE_VERSION,confirmed:true,privacyConsent:true,locale:input.locale,topic:input.topic,
    originalQuestion,confirmedQuestion,fields:Object.freeze(fields)
  });
}

