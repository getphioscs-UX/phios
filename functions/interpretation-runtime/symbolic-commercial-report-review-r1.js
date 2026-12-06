import knowledge from '../../content/interpretation/symbolic/c5-owner-commercial-coordinate-addendum-v1.json';
import {prepareSymbolicReportReview} from './symbolic-formal-report-r1.js';

const entries = new Map(knowledge.entries.map(entry => [entry.coordinate, entry]));

function selectedEntries(pack) {
  const projection = pack.confirmedProjection;
  if (pack.method === 'TAROT') {
    return (projection.cards || []).map(card => ({
      entry:entries.get(card.cardId), position:card.position, orientation:card.orientation
    })).filter(selection => selection.entry);
  }
  if (pack.method !== 'I_CHING') return [];
  const primary = projection.primary?.hexagramId;
  const relating = projection.relating?.hexagramId;
  return [
    {entry:entries.get(primary), role:'PRIMARY'},
    ...(projection.changingLines || []).map(linePosition => ({
      entry:entries.get(primary + ':L' + linePosition), role:'PRIMARY', linePosition
    })),
    {entry:entries.get(relating), role:'RELATING'}
  ].filter(selection => selection.entry);
}

function boundUnit(pack, {entry,position,orientation,role,linePosition}) {
  if (position) return pack.sourceUnits.find(unit =>
    unit.evidenceRef === entry.coordinate && unit.position?.positionId === position.positionId &&
    unit.position.order === position.order && unit.orientation === orientation);
  const canonical = pack.sourceUnits.find(unit =>
    unit.evidenceRef === entry.reference && unit.role === role &&
    (unit.linePosition ?? null) === (linePosition ?? null));
  if (!canonical) return undefined;
  return pack.sourceUnits.find(unit => unit.evidenceRef === entry.coordinate &&
    (unit.role ?? 'PRIMARY') === role &&
    (unit.linePosition ?? null) === (linePosition ?? null)) || canonical;
}

// The caller supplies a server-resolved pack. This path grants no execution or publication permission.
export async function prepareCommercialSymbolicReportReview(intake, trustedSourcePack) {
  const pack = structuredClone(trustedSourcePack);
  for (const selection of selectedEntries(pack)) {
    const {entry} = selection;
    const unit = boundUnit(pack, selection);
    const explanation = entry.localeProjections[pack.language];
    if (!unit || !explanation || (pack.method === 'TAROT' && !unit.sourceText)) {
      throw Error('SYMBOLIC_ENRICHMENT_TRUSTED_BINDING_REQUIRED');
    }
    unit.ownerCommercialKnowledge = {
      version:knowledge.schemaVersion,
      coordinate:entry.coordinate,
      reference:entry.reference,
      originalSource:entry.locator,
      ...explanation
    };
  }
  return prepareSymbolicReportReview(intake, pack);
}
