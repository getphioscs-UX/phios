import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const main = '9a14314485d876d7d5a07b950dcf68f5afb35775';
const pins = new Map([
  ['scripts/check-reading-evidence-boundary.mjs','4e37009acf876c56c6148ba0b78136dbefa3c7621b1c66a1e3a4d55dee2ad862'],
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

// R3.2 historical presentation assertions keep their original frozen digests.
// Only these WS-09 bytes can be checked against the exact Main predecessor.
const m3cReadingVersions = new Map([
  [
    "assets/js/modules/navigation-loader.js",
    [
      "93937470d353d53f4e1b6c944450c869d2e1b61c9034c0bf9af07a85431c0d17",
      "b8c587b23b689df9122e8651b59623e55180beb40f2ccfde1a896d9adec301eb"
    ]
  ],
  [
    "assets/js/modules/reading-loader.js",
    [
      "e7c28a8ac849b68f27042508780274964660137affbdb2b666b71e8c609b4e7b",
      "b07cf4e3987ebfb5bc4b5b0ff386c8511fa7d7ce8dc01bc0eb340e725dabb2ad"
    ]
  ],
  [
    "assets/js/modules/reading-navigation.js",
    [
      "ebe4845003c7c35b5dd168a552a47c90dadb9a50a5d87656ec23058ea9d521f3",
      "096bd38ab9005f753502758fc76f69e6b7267e94230485ecc74748e25c41b7dc"
    ]
  ],
  [
    "assets/js/modules/reconstruction-reading.js",
    [
      "895fe8f30ff8de3c56d91a0b42def97323be559834666bb118562e35daeca722",
      "6be111573bcbd32722e804efa73b921e26f3404738e7efa8b773660f37e4f875"
    ]
  ],
  [
    "assets/js/modules/runtime-persistence.js",
    [
      "2cc87a5866ce5378fbacb9aca89ec182ff3887cf771c80614b5f164e427fd33d",
      "64ab7d54cd3cb4540ed15d879f28fe145a26260fecf8bf9d9efd7f65aaca7708"
    ]
  ],
  [
    "functions/api/navigate-runtime.js",
    [
      "5148746542baa77f36fde7f4fd42f621b874b4dbf6d13375efdc572f21da5eb4",
      "c82532174e2104c9a4362c752b950f438ef7dbae9d9db106fa5f19840b03d567"
    ]
  ],
  [
    "functions/api/read-runtime.js",
    [
      "dfcd72a25e7289da87763d58cc586906d6cb263f1d2f6b4aa77c5312c8b0ef88",
      "281d9112e02ec473cd88aed8a6480b647aec5eb765ca91ed29892ad1168db894"
    ]
  ],
  [
    "functions/runtime/navigation/reading-navigation-contract.js",
    [
      "e13cbe27699a2c8ace980eab46c7ba22c379ff97d82db7e121def2726b6f3001",
      "c05fa5ff047465c00018eff9efc9ef5c8d604a1e49b045cd3011dc41cd97c8b3"
    ]
  ],
  [
    "functions/runtime/navigation/rule-navigation.js",
    [
      "2b324f5b79f5644fa061127cc313c4c2a7cfbcb5e4a1b17c9f22f5ed41dc4979",
      "cdc8b7fa35c7bfeff98051803fb17b010146bb07593c827e6506f11040536f00"
    ]
  ],
  [
    "functions/runtime/reading/navigation-readiness.js",
    [
      "974a9cd27616aac887c9dde055bb105b5fc0936f349638342ede84decf84d749",
      "933bab437e795c53d34adffa2baa8d58350214e35585e2b7cbc9584d8fc0b05a"
    ]
  ],
  [
    "functions/runtime/reading/reading-evidence-boundary.js",
    [
      "c8f45b85280ad959abd87e65e61b3fc05926d09098c9c043e5e611e3faf32dcd",
      "aa7cbb19ca6fff6dd6f386f00a41a0d05dc0146ef6e8693b623c37c35400d222"
    ]
  ],
  [
    "functions/runtime/reading/rule-reading.js",
    [
      "03352e4a0ae8d0d9aac9e5c4354c6f5a6e76ec0443b5cd8e7bab98a4762a5fd4",
      "d55319a17fc03d368828e5bc01a34a3292acb38529e599e5fae20b473dfb3506"
    ]
  ],
  [
    "functions/runtime/reconstruction/rule-reconstruction.js",
    [
      "f7290e8778bf52276c513874df95a211ed47baca46f0afaeb6b05e507cd464e5",
      "b603a4d51845ab533a3ef80e5195755068e2b2a4f0dae330cdd75e91f2c03174"
    ]
  ]
]);
export function readingPresentationDigest(file, current) {
  const pair=m3cReadingVersions.get(file);
  if(!pair)return current;
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  const physical=fs.readFileSync(file);
  assert.equal(digest(physical),pair[1],'R94_PHYSICAL_DRIFT:'+file);
  assert.equal(current,pair[1],'R94_CHECK_INPUT_DRIFT:'+file);
  assert.deepEqual(physical,execFileSync('git',['show','3c53c60b11e43fefe46411aba3bbb56968f97235:'+file]));
  const original=execFileSync('git',['show',main+':'+file]);
  assert.equal(digest(original),pair[0],'R94_ORIGINAL_DRIFT:'+file);
  return digest(original);
}
