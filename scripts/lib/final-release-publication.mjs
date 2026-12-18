import fs from 'node:fs';import {fileURLToPath} from 'node:url';import {buildSync} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {finalReleaseBuildPolicy as releasePolicy} from '../../functions/_lib/final-release-scope.js';
export function finalReleaseBuildPolicy(env={}) {
  if (env.GITHUB_EVENT_NAME !== 'pull_request' || env.GITHUB_HEAD_REF !== 'codex/post-pr23-critical-runtime-r1'
      || env.GITHUB_REPOSITORY?.toLowerCase() !== 'getphioscs-ux/phios') return releasePolicy(env);
  if (env.GITHUB_REF !== 'refs/pull/30/merge' || env.CF_PAGES === '1') throw Error('PR30_BUILD_IDENTITY_INVALID');
  // PTRC checks out the head. GITHUB_SHA may instead identify a synthetic merge.
  const commit = execFileSync('git', ['rev-parse','HEAD'], {encoding:'utf8'}).trim();
  return {active:true, preview:true, mode:'PR30_READ_ONLY', commit};
}
export function isolateFinalReleaseWorker(workerFile,policy){
 if(!policy.active)return fs.readFileSync(workerFile,'utf8');
 const scope=fileURLToPath(new URL('../../functions/_lib/final-release-scope.js',import.meta.url));
 const originalImport=JSON.stringify(workerFile.replaceAll('\\','/')),scopeImport=JSON.stringify(scope.replaceAll('\\','/'));
 // Production gets no Preview wrapper or environment override at all.
 const previewImport=JSON.stringify(fileURLToPath(new URL('./pr30-read-only-preview.mjs',import.meta.url)).replaceAll('\\','/'));
 const contents=policy.mode==='PR30_READ_ONLY'?
 `import original from ${originalImport};import {readOnlyPreview} from ${previewImport};export default readOnlyPreview(original,${JSON.stringify(policy.commit)});`:
 policy.preview?`import original from ${originalImport};import {wrapFinalReleaseWorker} from ${scopeImport};export default wrapFinalReleaseWorker(original,${JSON.stringify(policy)});`:
 `import original from ${originalImport};import {finalInternalPath} from ${scopeImport};export default {...original,async fetch(request,env,ctx){const response=finalInternalPath(new URL(request.url).pathname)?new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}}):await original.fetch(request,env,ctx);const result=new Response(response.body,response);result.headers.set('X-PHIOS-Source-Commit',${JSON.stringify(policy.commit)});return result;}};`;
 return buildSync({stdin:{contents,resolveDir:process.cwd(),sourcefile:'final-release-scope.mjs'},bundle:true,format:'esm',platform:'browser',target:'esnext',write:false,external:['cloudflare:*','node:*'],logLevel:'silent'}).outputFiles[0].text;
}
