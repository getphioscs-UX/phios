import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const policy=JSON.parse(fs.readFileSync('docs/repository-admission.json','utf8'));
const git=(...args)=>execFileSync('git',['--no-optional-locks','-c','core.quotepath=false',...args],{encoding:'utf8',maxBuffer:240e6}).trimEnd();
const parts=x=>x.split('\0').filter(Boolean);
const sha=b=>createHash('sha256').update(b).digest('hex');
const temp=/(^|\/)(node_modules|\.wrangler|\.pages-output[^/]*|\.phios-scratch|\.cache|\.git)(\/|$)|\.(tmp|swp|bundle|pack)$/i;
const restricted=/(^|\/)(\.env(\..+)?|\.dev\.vars.*|\.npmrc|id_rsa|\.aws|\.ssh)(\/|$)|\.(pfx|pem|key|sqlite3?)$/i;
function admit(p,buf,entry,duplicate){
 if(temp.test(p)||restricted.test(p))return 'DENY_PATH';
 if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:sk|rk)_(?:live|test)_[a-zA-Z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{30,}/.test(buf.toString('latin1')))return 'DENY_SECRET';
 if(!entry||['owner','purpose','authority','kind','basis'].some(k=>!entry[k]?.trim()))return 'REVIEW_OWNER';
 if(!['code','documentation','contract','test','workflow','asset','generated'].includes(entry.kind))return 'REVIEW_KIND';
 if(/^(?:dist|artifacts|output|tmp|tools\/review)\//.test(p)&&entry.kind!=='generated')return 'REVIEW_OUTPUT';
 if(entry.kind==='asset'||/\.(webp|png|jpg|jpeg|pdf|mp4|woff2|svg)$/i.test(p)){
  if(!entry.registry||!entry.id||!entry.rights||!entry.version||!entry.locale||!entry.visibility||!entry.references?.length||entry.sha256!==sha(buf))return 'REVIEW_ASSET';
  if(duplicate&&!entry.variantReason)return 'REVIEW_DUPLICATE';
 }
 if(entry.kind==='generated'&&!(entry.generator&&entry.inputs&&entry.digest===sha(buf)&&entry.exception&&entry.reviewBy))return 'REVIEW_OUTPUT';
 return 'PASS'
}
if(process.argv.includes('--self-test')){
 const normal={kind:'documentation',owner:'test',purpose:'spec',authority:'docs',basis:'fixture'};
 for(let [p,s,e,want] of [['docs/test.md','x',normal,'PASS'],['.pages-output/a.js','x',normal,'DENY_PATH'],['node_modules/pkg/a','x',normal,'DENY_PATH'],['.env.local','x',normal,'DENY_PATH'],['docs/x','sk_'+'live_'+'a'.repeat(18),normal,'DENY_SECRET'],['new.txt','x',null,'REVIEW_OWNER'],['art.webp','x',normal,'REVIEW_ASSET'],['build.json','x',{...normal,kind:'generated'},'REVIEW_OUTPUT']])assert.equal(admit(p,Buffer.from(s),e,false),want);
 console.log('Admission fixtures passed: 8');process.exit(0)
}
if(process.argv.includes('--publication')){
 const root='.pages-output';
 for(const required of ['_worker.js','_headers','_routes.json','_redirects','index.html'])assert(fs.existsSync(path.join(root,required)),required);
 for(const blocked of ['AGENTS.md','README.md','GOVERNANCE.md','docs','.phios-scratch','.github','scripts','node_modules','.git'])assert(!fs.existsSync(path.join(root,blocked)),blocked);
 console.log('Publication boundary passed');process.exit(0)
}
const base=process.argv[2]||policy.baseline;
if(!/^[0-9a-f]{40}$/.test(base))throw Error('Use a full approved base SHA');
git('merge-base','--is-ancestor',base,'HEAD');
const tree=rev=>parts(git('ls-tree','-rlz',rev)).map(l=>{const i=l.indexOf('\t'),[mode,type,oid,n]=l.slice(0,i).trim().split(/\s+/);return {p:l.slice(i+1),oid,n:Number(n)||0,mode}});
const before=tree(base),now=tree('HEAD'),basePaths=new Set(before.map(x=>x.p)),seen=new Set(before.map(x=>x.oid));
const total=rows=>rows.reduce((n,x)=>n+x.n,0);
let decisions=[],warnings=[],dupes=0;
for(const x of now){
 if(seen.has(x.oid)&&!basePaths.has(x.p))dupes++;
 if(!basePaths.has(x.p)){
  let e=policy.files[x.p],result=x.mode==='120000'||x.mode==='160000'?'REVIEW_LINK':admit(x.p,fs.readFileSync(x.p),e,seen.has(x.oid));
  if(result==='PASS'&&e.registry){
   if(!e.references?.length||!basePaths.has(e.registry)||!fs.readFileSync(e.registry,'utf8').includes(e.id)||!e.references.every(p=>fs.existsSync(p)))result='REVIEW_REGISTRY';
  }
  decisions.push([x.p,result]);if(x.n>policy.warnFileBytes)warnings.push('review size '+x.p)
 }
 seen.add(x.oid)
}
if(total(now)>total(before)*policy.warnGrowth)warnings.push('review aggregate growth');
let wt=git('worktree','list','--porcelain').split('\n\n'),reg=policy.lifecycle;
if(!reg.owner||!reg.writer||!reg.purpose||!reg.expiry||!reg.branch||reg.base!==policy.baseline)throw Error('Missing worktree registration');
if(!process.env.CI&&process.argv.includes('--task')&&git('branch','--show-current')!==reg.branch)throw Error('Unexpected task branch');
let current=git('branch','--show-current');
if(current==='main'&&git('status','--porcelain'))throw Error('Dirty main');
let dirty=0,locked=0,stale=0;
for(let t of wt){if(t.includes('\nlocked'))locked++;if(t.includes('\nprunable'))stale++;let r=t.split('\n')[0].slice(9);if(fs.existsSync(r)&&git('-C',r,'status','--porcelain','-uno'))dirty++}
const other=parts(git('ls-files','-o','--exclude-standard','-z')),ignored=parts(git('ls-files','-o','-i','--exclude-standard','-z'));
function size(files){return files.reduce((n,p)=>n+(fs.lstatSync(p).size||0),0)}
const summary={base,head:git('rev-parse','HEAD'),tracked:now.length,bytes:total(now),baselineBytes:total(before),delta:total(now)-total(before),large:now.filter(x=>x.n>policy.warnFileBytes).length,duplicateBlobCount:now.length-new Set(now.map(x=>x.oid)).size,dupes,other:other.length,otherBytes:size(other),ignored:ignored.length,ignoredBytes:size(ignored),objects:git('count-objects','-v'),branchCount:git('branch','--list').split('\n').filter(Boolean).length,worktrees:wt.length,dirty,locked,stale,decisions,warnings};
console.log(JSON.stringify(summary,null,2));if(decisions.some(x=>x[1]!=='PASS'))process.exitCode=1;
