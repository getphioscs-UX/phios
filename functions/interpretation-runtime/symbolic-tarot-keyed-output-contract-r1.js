export function tarotKeyedResponseSchema(review, originalSchema, {cardSlots = false} = {}) {
  if (review.snapshot.method !== 'TAROT') throw Error('TAROT_REVIEW_REQUIRED');
  const {reviewDigest, language, sections} = originalSchema.properties;
  const {id, body, factRefs, evidenceRefs} = sections.items.properties;
  const entry = closedObject({body, factRefs, evidenceRefs});
  const cardSection = cardSlots ? closedObject({cards:closedObject(Object.fromEntries(
    trustedCardSlots(review).map(({positionId, evidenceRef, orientation}) => [positionId, closedObject({
      body:{...body, description:`Interpret ${evidenceRef} in position ${positionId}, orientation ${orientation}.`},
      factRefs,
      evidenceRef:{type:"string", enum:[evidenceRef]}
    })])
  ))}) : entry;
  return closedObject({
    reviewDigest, language,
    sections: closedObject(Object.fromEntries(id.enum.map(key => [key, key === "T05" ? cardSection : entry])))
  });
}

function closedObject(properties) {
  return {type:'object', additionalProperties:false, required:Object.keys(properties), properties};
}

export function serializeTarotKeyedResponse(raw, review, schema, validateDraft) {
  const result = JSON.parse(raw);
  rejectDuplicateKeys(raw);
  checkShape(result, schema);
  const ids = schema.properties.sections.required;
  const cardKeys = review.snapshot.sourceUnits.filter(unit => unit.position).map(unit => unit.evidenceRef);
  const draft = {
    reviewDigest:result.reviewDigest,
    language:result.language,
    sections:ids.map(id => {
      if (id === 'T05' && Object.hasOwn(schema.properties.sections.properties.T05.properties, 'cards')) {
        return assembleCardSection(review, result.sections.T05.cards);
      }
      return {id, ...result.sections[id], itemKeys:id === 'T05' ? cardKeys : []};
    })
  };
  return {draft, validation:validateDraft(review, draft)};
}


function trustedCardSlots(review) {
  const source = review.snapshot.sourceUnits.filter(unit => unit.position);
  const drawn = review.snapshot.confirmedProjection.cards;
  if (!source.length || drawn.length !== source.length ||
      new Set(source.map(unit => unit.position.positionId)).size !== source.length) {
    throw Error('TAROT_CARD_SLOT_SNAPSHOT_MISMATCH');
  }
  return source.map((unit,index) => {
    const card = drawn[index];
    const {positionId, order} = unit.position;
    if (!/^[A-Z][A-Z0-9_]*$/.test(positionId) || order !== index + 1 ||
        card.position.positionId !== positionId || card.position.order !== order ||
        card.cardId !== unit.evidenceRef || card.orientation !== unit.orientation) {
      throw Error('TAROT_CARD_SLOT_SNAPSHOT_MISMATCH');
    }
    return {positionId, evidenceRef:unit.evidenceRef, orientation:unit.orientation};
  });
}

function assembleCardSection(review, cards) {
  const slots = trustedCardSlots(review);
  const entries = slots.map(({positionId,evidenceRef}) => {
    const entry = cards[positionId];
    if (typeof entry?.body !== 'string' || !entry.body.trim() || entry.evidenceRef !== evidenceRef) {
      throw Error('TAROT_CARD_SLOT_CONTENT_REQUIRED');
    }
    if (new Set(entry.factRefs).size !== entry.factRefs.length) throw Error('TAROT_CARD_SLOT_DUPLICATE_FACT');
    return entry;
  });
  return {
    id:'T05',
    body:entries.map(entry => entry.body).join('\n\n'),
    itemKeys:slots.map(slot => slot.evidenceRef),
    factRefs:[...new Set(entries.flatMap(entry => entry.factRefs))],
    evidenceRefs:[...new Set(entries.map(entry => entry.evidenceRef))]
  };
}
function checkShape(value, schema) {
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).length !== schema.required.length ||
        schema.required.some(key => !Object.hasOwn(value, key))) throw Error('TAROT_KEYED_SHAPE_REJECTED');
    for (const key of schema.required) checkShape(value[key], schema.properties[key]);
    return;
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value)) throw Error('TAROT_KEYED_SHAPE_REJECTED');
    for (const item of value) checkShape(item, schema.items);
    return;
  }
  if (schema.type !== 'string' || typeof value !== 'string' ||
      (schema.enum && !schema.enum.includes(value))) throw Error('TAROT_KEYED_SHAPE_REJECTED');
}

// Inspect syntactically valid JSON before relying on JSON.parse's last-key-wins result.
function rejectDuplicateKeys(raw) {
  const tokens = raw.match(/"(?:\\[\s\S]|[^"\\])*"|[{}:\[\]]/g) || [];
  const scopes = [];
  for (const [index, token] of tokens.entries()) {
    if (token === '{' || token === '[') scopes.push(new Set());
    else if (token === '}' || token === ']') scopes.pop();
    else if (token.startsWith('"') && tokens[index + 1] === ':') {
      const key = JSON.parse(token);
      const scope = scopes.at(-1);
      if (scope.has(key)) throw Error('TAROT_KEYED_DUPLICATE_PROPERTY');
      scope.add(key);
    }
  }
}
