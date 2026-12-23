import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const main = '9a14314485d876d7d5a07b950dcf68f5afb35775';
const pins = new Map([
  ['scripts/check-navigation-path-rules.mjs','efd7da6250fdc9405cf11aabefff93bf58dd79f1c162397a6dddff5b513468e9'],
  ['scripts/check-book-1-runtime-alignment.mjs','821de70d0dd6e5b288148d0ca3d636e9aac85731083fb736a9b37e9d2d434935'],
  ['scripts/check-reading-navigation-contract.mjs','2ace5e7e2c397a285a369a34e003e80bb8157c6516420c8e98c23970b48423c7']
]);

// Export only the frozen local dependencies. Nothing is loaded from the
// candidate by the child. Missing history, altered scripts or failed assertions fail CI.
export function checkHistorical(script) {
  assert(pins.has(script));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'phios-reading-'));
  try {
    const names = execFileSync('git',['ls-tree','-r','--name-only',main,'--',
      'functions/runtime','reality-reading.html','reality-reconstruction.html',script],
      {encoding:'utf8'}).trim().split('\n');
    const batch = execFileSync('git',['cat-file','--batch'],{
      input:names.map(p=>main+':'+p+'\n').join(''),maxBuffer:16e6
    });
    let offset=0;
    for (const name of names) {
      const end=batch.indexOf(10,offset);
      const header=batch.toString('utf8',offset,end).match(/^[0-9a-f]{40} blob (\d+)$/);
      assert(header,name);
      const bytes=batch.subarray(end+1,end+1+Number(header[1]));
      offset=end+2+bytes.length;
      const file=path.resolve(dir,name);
      assert(file.startsWith(dir+path.sep));
      if (name===script) assert.equal(createHash('sha256').update(bytes).digest('hex'),pins.get(script));
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,bytes,{flag:'wx'});
    }
    fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
    execFileSync(process.execPath,[script],{cwd:dir,stdio:'inherit',env:{...process.env,NODE_OPTIONS:''}});
    console.log('PASS historical',main,script,pins.get(script));
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

export function observation(n, extra={}) {
  return {
    statementId:'s'+n, eventId:'e'+n, sourceId:'source'+n, rootId:'root'+n,
    period:'2026-01-0'+n, unit:'review', subject:'demo', object:'book',
    kind:'action', confirmed:true, text:'Reviewed the draft.', ...extra
  };
}

export function fixture(seed={}) {
  const subject=seed.runtimeEntityId || 'demo';
  const facts=seed.evidenceBoundary?.observedEvidence || ['Reviewed the draft.','Reviewed the draft.'];
  const input={
    schemaVersion:'phi-os.reading-input.v1', runtimeEntryId:'entry',...seed,runtimeEntityId:subject,
    runtimeEntry:{desiredDirection:{summary:'Review time'},...seed.runtimeEntry,evidenceVersion:1},
    reconstruction:{primaryArc:'formation',...seed.reconstruction,
      grammarStates:seed.grammarStates || [{code:'G7',confidence:.8}],
      evidenceVersion:1,reconstructionVersion:1,
      readingGate:{allowed:true,status:'ready',reconstruction_version:1}},
    evidenceBoundary:{reportedExperience:['I reviewed it'],...seed.evidenceBoundary,
      statements:facts.map((text,i)=>observation(i+1,{subject,text})),
      window:{from:'2026-01-01',to:'2026-01-10'}},
    interpretationPolicy:{evidenceBeforeInterpretation:true,preserveUnknownReality:true}
  };
  return {input,fictional:true,allowed:true,purpose:'COMPARE',revision:'reading-case-1',
    focus:(input.runtimeEntry.desiredTransition || input.runtimeEntry.desiredDirection).summary,
    expiresAt:Date.now()+60000,revoked:false,gateSource:'reconstruction'};
}

export function navigationBody(reading) {
  return {schemaVersion:'phi-os.navigation-input.v1',runtimeEntityId:reading.runtimeEntityId,
    runtimeEntryId:reading.runtimeEntryId,reading,evidenceBoundary:reading.evidenceBoundary,
    interpretationPolicy:{evidenceBeforeInterpretation:true,preserveUnknownReality:true},
    navigationPolicy:{userChoiceRequired:true,automaticPathSelectionAllowed:false}};
}

export async function invoke(handler,scope,body,options={}) {
  const route=body.readingInput?'read':'navigate';
  const request=new Request('https://fiction.invalid/api/'+route+'-runtime',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({...body,options:{...options,provider:'rule_engine',deepReading:false}})
  });
  const response=await handler({request,env:{},data:{resolveReadingScope:async()=>scope}});
  return {http:response.status,...await response.json()};
}
