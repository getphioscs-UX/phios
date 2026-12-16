from pathlib import Path
import json,importlib.util,tempfile,copy,os
root=Path(__file__).resolve().parents[1];spec=importlib.util.spec_from_file_location('refresh',root/'scripts/refresh-world-country-evidence.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
ref,actual,raw=m.load_active(root);output=Path(os.environ['WORLD_GLOBAL_OUTPUT']);results=[]
with tempfile.TemporaryDirectory(prefix='refresh-contract-',dir=output)as td:
 t=Path(td);(t/'content/world').mkdir(parents=True);(t/ref['snapshotPath']).write_bytes(raw);(t/m.POINTER).write_bytes((root/m.POINTER).read_bytes())
 candidate=copy.deepcopy(actual)
 for s in candidate['series']:
  s['observations']=[]
  if s['readStatus']=='SUCCESS':s['observations']=[{'countryCode':'MYS','period':2025,'value':0,'qualityState':'OBSERVED','sourceUnit':None,'decimal':1,'sourceStatus':None,'footnote':None}]
 candidate['retrievedAt']='2026-12-16T12:00:00+00:00';before=copy.deepcopy(candidate)
 a=m.stage_global_scope(t,candidate,True);p1=(t/m.POINTER).read_bytes();_,c2,_=m.load_active(t)
 results.append({'name':'predecessor bytes retained','passed':(t/ref['snapshotPath']).read_bytes()==raw and c2['predecessorSnapshot']['sha256']==ref['sha256']})
 results.append({'name':'caller source is not mutated','passed':candidate==before})
 b=m.stage_global_scope(t,candidate,True);results.append({'name':'idempotent source and projection version','passed':b['status']=='UNCHANGED_GLOBAL_SOURCE_VERSION'and(t/m.POINTER).read_bytes()==p1})
 results.append({'name':'zero remains an observation','passed':all(x['values']==1 for x in c2['coverageMatrix'][0]['indicators'])})
 results.append({'name':'partial failures preserve unrelated success','passed':len(c2['sourceFailures'])==3 and sum(s['readStatus']=='SUCCESS'for s in c2['series'])==31})
 bad=copy.deepcopy(candidate);next(s for s in bad['series']if s['readStatus']=='SUCCESS')['licenseStatus']='RIGHTS_PENDING'
 try:m.stage_global_scope(t,bad,True);raise AssertionError('missing rights admitted')
 except ValueError:results.append({'name':'failed rights do not replace pointer','passed':(t/m.POINTER).read_bytes()==p1})
 results.append({'name':'no scheduler private or model capability','passed':c2['sourceReview']['providerCostsGranted']is False and c2['sourceReview']['privateUseGranted']is False and c2['productionAutomaticRefreshEnabled']is False})
 assert all(r['passed']for r in results),results
(output/'REFRESH-CONTRACT-RESULT.json').write_text(json.dumps({'scope':'ISOLATED_WRITER_FIXTURE_NOT_GLOBAL_DATA_QUALITY','checks':results,'providerCalls':0,'productionWrites':0},indent=2),encoding='utf-8');print(json.dumps({'checks':len(results),'status':'PASS'}))
