// WS-09 logical contracts only. Never accept the resolver or its records from the client.
import { SUBJECT_TYPES } from '../../functions/profile/subject-context-r1.js';

const requireValid = ok => { if (!ok) throw new Error('RA_V1_DENIED'); };
const id = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,96}$/.test(s);
function shape(value, keys) {
  requireValid(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value,k)));
}
const operations = {
  PROFILE_READ: ['profile'], REALITY_READ: ['condition','wish','budget','world'],
  REALITY_WRITE: ['condition','wish'], MEMBER_MANAGE: ['membership'],
  BUDGET_MANAGE: ['budget'], SIMULATION_USE: ['scenario'],
  REPORT_READ: ['report'], EXPORT: ['condition'], SHARE: ['condition','wish']
};
const bindings = ['actor','subject','resource','revision','operation','purpose'];
const live = (row, now) => row?.active === true && row.revoked === false &&
  Number.isSafeInteger(row.from) && row.from <= now && Number.isSafeInteger(row.until) && now < row.until;

// resolve must re-read verified session, owner policy, membership, scoped grant and consent each time.
export function authorize(request, resolve, now) {
  shape(request, bindings);
  requireValid(bindings.every(k => id(request[k])) && Number.isSafeInteger(now));
  const {actor,subject,resource,revision,operation,purpose} = request;
  const {session,member,grant,consent,record,entitled} = resolve({...request}) ?? {};
  requireValid(record && typeof record === 'object');
  requireValid(SUBJECT_TYPES.includes(record.type) && record.subject === subject &&
    record.resource === resource && record.revision === revision && record.restricted === false &&
    record.requiresGuardianAuthority === false && Object.hasOwn(operations,operation) &&
    operations[operation].includes(record.kind));
  if (record.type === 'COUNTRY') {
    requireValid(record.visibility === 'PUBLIC' && record.owner === 'WORLD' && record.admitted === true &&
      record.kind === 'world' && operation === 'REALITY_READ' && purpose === 'OBSERVE');
    return;
  }
  requireValid(['PRIVATE','SHARED'].includes(record.visibility) &&
    (record.visibility === 'PRIVATE' ? record.owner === actor && record.type === 'PERSONAL' :
      record.sharedExplicitly === true && record.kind !== 'report') &&
    live(session,now) && session.verified === true && session.actor === actor &&
    live(member,now) && member.subject === subject && member.actor === actor &&
    ['OWNER','EDITOR','VIEWER'].includes(member.role) && grant?.role === member.role &&
    (member.role !== 'VIEWER' || operation.endsWith('_READ')) &&
    (operation !== 'MEMBER_MANAGE' || member.role === 'OWNER') &&
    (operation !== 'SIMULATION_USE' || entitled === true));
  for (const row of [grant,consent]) {
    requireValid(live(row,now) && bindings.every(k => row[k] === request[k]));
  }
  if (operation === 'SHARE' || operation === 'EXPORT') {
    requireValid(id(consent.recipient) && grant.recipient === consent.recipient);
  }
  requireValid(id(consent.ref) && grant.consentRef === consent.ref);
}

const envelope = ['version','kind','run','actor','subject','mode'];
const modes = ['FICTIONAL','HYBRID','REALITY_BASED'];
const stages = ['SimulationParticipation','SimulationInputSnapshot','SimulationOutcome',
  'RealityActionProposal','ConfirmedAction','ActualObservation'];
const fields = [
  ['scenario','revision'], ['inputs','assumedHours'], ['simulatedHours'],
  ['proposedHours','target','revision'], ['confirmationRef','confirmedAt'], ['observationRef','effectiveAt','recordedAt']
];
const hours = n => Number.isInteger(n) && n >= 0 && n <= 168;

// Validate a server-held, append-only run prefix. Only the owner service can attest new facts.
// Input refs identify approved scalar fields. Raw records must never cross the boundary.
export function validateRun(events, resolve, now, attest) {
  requireValid(Array.isArray(events) && events.length >= 1 && events.length <= stages.length);
  const first = events[0];
  const {actor,subject,mode} = first;
  const check = (resource,revision,operation,purpose) =>
    authorize({actor,subject,resource,revision,operation,purpose},resolve,now);
  for (let i=0; i<events.length; i++) {
    const event = events[i];
    shape(event,[...envelope,...fields[i]]);
    requireValid(event.version === 1 && event.kind === stages[i] && id(event.run) &&
      modes.includes(mode) && envelope.every(k => k === 'kind' || first[k] === event[k]));
    switch (event.kind) {
      case 'SimulationParticipation':
        check(event.scenario,event.revision,'SIMULATION_USE','SIMULATE');
        break;
      case 'SimulationInputSnapshot': {
        const real = mode !== 'FICTIONAL';
        requireValid(Array.isArray(event.inputs) && event.inputs.length === Number(real) &&
          (mode === 'REALITY_BASED' ? event.assumedHours === null : hours(event.assumedHours)));
        for (const input of event.inputs) {
          shape(input,['resource','revision','field','hours']);
          requireValid(input.field === 'availableHours' && hours(input.hours));
          check(input.resource,input.revision,'REALITY_READ','SIMULATE');
          requireValid(attest(structuredClone(event),'SOURCE_FIELD') === true);
        }
        break;
      }
      case 'SimulationOutcome': requireValid(hours(event.simulatedHours)); break;
      case 'RealityActionProposal':
        requireValid(hours(event.proposedHours) && id(event.target) && id(event.revision));
        break;
      case 'ConfirmedAction':
        check(events[3].target,events[3].revision,'REALITY_WRITE','PLAN');
        requireValid(id(event.confirmationRef) && Number.isSafeInteger(event.confirmedAt) &&
          event.confirmedAt <= now && attest(structuredClone(events.slice(0,5)),'EXPLICIT_CONFIRMATION') === true);
        break;
      case 'ActualObservation':
        check(events[3].target,events[3].revision,'REALITY_WRITE','OBSERVE');
        requireValid(id(event.observationRef) && event.observationRef !== events[4].confirmationRef &&
          Number.isSafeInteger(event.effectiveAt) && Number.isSafeInteger(event.recordedAt) &&
          events[4].confirmedAt <= event.effectiveAt && event.effectiveAt <= event.recordedAt && event.recordedAt <= now &&
          attest(structuredClone(events),'INDEPENDENT_OBSERVATION') === true);
    }
  }
  return events.at(-1).kind;
}
