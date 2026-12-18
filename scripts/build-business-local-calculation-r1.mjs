import fs from 'node:fs';import {createHash} from 'node:crypto';import {build} from 'esbuild';
const output='assets/customer-ui/js/surfaces/business-local-calculation.js';
const result=await build({entryPoints:['scripts/entries/business-local-calculation-r1.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',outfile:output,write:false,metafile:true,legalComments:'inline',treeShaking:true});
const hash=b=>createHash('sha256').update(b).digest('hex'),inputs=Object.keys(result.metafile.inputs).sort().map(path=>({path,sha256:hash(fs.readFileSync(path))}));
const raw=Buffer.concat([Buffer.from('// Generated from the existing Subject/Financial calculation authority. No upload, account, Provider or separate formula authority.\n// Source pins: '+JSON.stringify(inputs)+'\n'),Buffer.from(result.outputFiles[0].contents)]);
if(process.argv.includes('--check')){if(!fs.existsSync(output)||!fs.readFileSync(output).equals(raw))throw Error('BUSINESS_LOCAL_CALCULATION_BUILD_STALE');}else fs.writeFileSync(output,raw);
console.log(JSON.stringify({output,bytes:raw.length,sourceModules:inputs.length,verified:process.argv.includes('--check'),networkCalls:0}));
