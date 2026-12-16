"""Manual World Bank refresh. Local candidate files only; never schedules or publishes."""
from pathlib import Path
import argparse,base64,copy,concurrent.futures,csv,datetime,hashlib,io,json,math,os,re,subprocess,sys,urllib.request,zipfile
ROOT=Path(__file__).resolve().parents[1]
POINTER='content/world/world-country-public-evidence-current.json'
BASELINE='content/world/world-country-public-evidence-r1.json'
STATUS='content/world/world-country-refresh-status.json'
def digest(raw):return hashlib.sha256(raw).hexdigest()
def canonical(value):return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()
def checked_path(root,relative):
 p=(root/relative).resolve()
 if not p.is_relative_to(root.resolve()):raise ValueError('REFRESH_PATH_OUTSIDE_WORKSPACE')
 return p
def load_active(root):
 pointer=checked_path(root,POINTER)
 ref=json.loads(pointer.read_text(encoding='utf-8'))if pointer.exists()else {'snapshotPath':BASELINE}
 raw=checked_path(root,ref['snapshotPath']).read_bytes()
 if ref.get('sha256')and ref['sha256']!=digest(raw):raise ValueError('CURRENT_SNAPSHOT_DIGEST_MISMATCH')
 return ref,json.loads(raw),raw
def get(url):
 if not url.startswith('https://api.worldbank.org/v2/'):raise ValueError('OFFICIAL_WORLD_BANK_SOURCE_ONLY')
 with urllib.request.urlopen(urllib.request.Request(url,headers={'Accept':'application/json','User-Agent':'PHIOS-Manual-World-Evidence-Refresh/1'}),timeout=35)as response:
  if not response.geturl().startswith('https://api.worldbank.org/v2/')or 'json'not in response.headers.get('Content-Type',''):raise ValueError('SOURCE_REDIRECT_OR_MIME_REJECTED')
  raw=response.read(10_000_001)
  if len(raw)>10_000_000:raise ValueError('SOURCE_RESPONSE_SIZE_BOUND')
  return json.loads(raw),digest(raw)
def signature(snapshot):
 return digest(canonical({'identity':snapshot['identitySource']['countries'],'series':[{'id':s['indicatorId'],'metadata':s['metadataSha256'],'revision':s.get('sourceUpdatedAt'),'rows':sorted(s['observations'],key=lambda r:(r['countryCode'],r['period']))}for s in sorted(snapshot['series'],key=lambda s:s['indicatorId'])]}))
def changes(old,new):
 def rows(d):return {(s['indicatorId'],r['countryCode'],r['period']):r.get('value')for s in d['series']for r in s['observations']}
 a,b=rows(old),rows(new);return {'added':[{'key':list(k),'value':b[k]}for k in b.keys()-a.keys()],'revised':[{'key':list(k),'old':a[k],'new':b[k]}for k in a.keys()&b.keys()if a[k]!=b[k]],'noLongerReturned':[{'key':list(k),'old':a[k]}for k in a.keys()-b.keys()]}
def validate_scope(current,candidate):
 expected={r['id']for r in current['identitySource']['countries']}
 actual=[r['id']for r in candidate['identitySource']['countries']]
 if set(actual)!=expected or len(actual)!=len(set(actual)):raise ValueError('ACTIVE_IDENTITY_SCOPE_MUST_BE_PRESERVED')
 for series in candidate['series']:
  previous=next(s for s in current['series']if s['indicatorId']==series['indicatorId'])
  if series['metadata'].get('Unitofmeasure')!=previous['metadata'].get('Unitofmeasure'):raise ValueError('SOURCE_UNIT_CHANGE_REQUIRES_REVIEW')
  prior_units={r.get('sourceUnit')or None for r in previous['observations']}or{None}
  if any((r.get('sourceUnit')or None)not in prior_units for r in series['observations']):raise ValueError('SOURCE_ROW_UNIT_CHANGE_REQUIRES_REVIEW')
  old={(r['countryCode'],r['period']):r.get('value')for r in previous['observations']}
  new={(r['countryCode'],r['period']):r.get('value')for r in series['observations']}
  if len(new)!=len(series['observations']):raise ValueError('DUPLICATE_COUNTRY_PERIOD')
  if any(v is not None and new.get(k)is None for k,v in old.items()):raise ValueError('NUMERIC_HISTORY_DISAPPEARED_REQUIRES_REVIEW')
 return True
def validate(candidate,registered):
 if candidate.get('sourceFailures')or candidate.get('owner')!='WORLD_EVIDENCE':raise ValueError('SOURCE_FAILURE_NO_ACTIVE_VERSION_CHANGE')
 if set(s['indicatorId']for s in candidate['series'])!=set(registered):raise ValueError('REGISTERED_INDICATOR_COVERAGE_REQUIRED')
 identities={r['id']for r in candidate['identitySource']['countries']}
 for s in candidate['series']:
  if s['licenseStatus']!='INDICATOR_CC_BY_4_0_VERIFIED'or s['metadata'].get('License_Type')!='CC BY-4.0':raise ValueError('LICENSE_NOT_VERIFIED')
  for row in s['observations']:
   if row['countryCode']not in identities or not isinstance(row['period'],int)or row['period']<1960:raise ValueError('COUNTRY_PERIOD_INVALID')
   if row.get('value')is not None and row['period']>datetime.datetime.now(datetime.timezone.utc).year:raise ValueError('FUTURE_OBSERVATION_REJECTED')
   if row.get('value')is not None and(not isinstance(row['value'],(int,float))or not math.isfinite(row['value'])):raise ValueError('NONFINITE_SOURCE_VALUE')
 return True
def collect_full_scope(current,fetcher=get,now=None):
 """Same World Evidence owner/source2; explicit manual full-scope path, never a scheduler."""
 now=now or datetime.datetime.now(datetime.timezone.utc).isoformat();end=datetime.datetime.fromisoformat(now).year
 countries=current['identitySource']['countries'];ids={c['id']for c in countries};receipts=[]
 def read(url):
  body,h=fetcher(url);receipts.append({'url':url,'sha256':h,'retrievedAt':now})
  error=body.get('message')if isinstance(body,dict)else next((x.get('message')for x in body if isinstance(x,dict)and x.get('message')),None)if isinstance(body,list)else None
  if error:raise ValueError('SOURCE_ERROR_BODY:'+json.dumps(error))
  return body,h
 series=[]
 for old in current['series']:
  id=old['indicatorId'];mu=f'https://api.worldbank.org/v2/sources/2/series/{id}/metadata?format=json'
  meta,mh=read(mu)
  if not isinstance(meta,dict)or not isinstance(meta.get('source'),list):raise ValueError('METADATA_RESPONSE_SHAPE_INVALID')
  meta={x['id']:x['value']for x in meta.get('source',[{}])[0].get('concept',[{}])[0].get('variable',[{}])[0].get('metatype',[])}
  url=f'https://api.worldbank.org/v2/country/all/indicator/{id}?format=json&source=2&date=1960:{end}&per_page=20000';rows=[];hashes=[];page=1;updated=None
  while True:
   data,dh=read(url+'&page='+str(page))
   if not isinstance(data,list)or len(data)!=2 or not isinstance(data[0],dict)or not isinstance(data[1],list):raise ValueError('SOURCE_RESPONSE_SHAPE_INVALID')
   pages=int(data[0].get('pages',0))
   if pages<1 or pages>50:raise ValueError('SOURCE_PAGE_RANGE_INVALID')
   updated=data[0].get('lastupdated');hashes.append(dh)
   for row in data[1]:
    if row['countryiso3code']not in ids:continue
    if row['indicator']['id']!=id or not 1960<=int(row['date'])<=end:raise ValueError('SOURCE_IDENTITY_MISMATCH')
    rows.append({'countryCode':row['countryiso3code'],'countryCodeAlpha2':row['country']['id'],'period':int(row['date']),'value':row['value'],'qualityState':'OBSERVED'if row['value']is not None else'MISSING','sourceUnit':row.get('unit')or None,'decimal':row.get('decimal'),'sourceReturnedObservation':True})
   if page>=pages:break
   page+=1
  series.append({**old,'metadata':meta,'metadataSha256':mh,'metadataUrl':mu,'dataUrl':url,'dataSha256':hashes[0]if len(hashes)==1 else digest(canonical(hashes)),'dataPageDigests':hashes,'observations':rows,'readStatus':'SUCCESS','readError':None,'retrievedAt':now,'validatedAt':now,'sourceUpdatedAt':updated,'licenseStatus':'INDICATOR_CC_BY_4_0_VERIFIED'if meta.get('License_Type')=='CC BY-4.0'else'RIGHTS_PENDING'})
 out={**current,'retrievedAt':now,'validatedAt':now,'collectionMode':'EXPLICIT_MANUAL_FULL_ACTIVE_SCOPE_SOURCE2','observationArchiveRange':{'start':1960,'end':end},'series':series,'sourceFailures':[],'requestReceipts':receipts,'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False}
 out.pop('contentSignature',None);out.pop('predecessorSnapshot',None)
 validate(out,[s['indicatorId']for s in current['series']]);validate_scope(current,out)
 verified=datetime.datetime.now(datetime.timezone.utc).isoformat();out['validatedAt']=verified
 for s in out['series']:s['validatedAt']=verified
 out['projectionDigest']=digest(canonical({k:v for k,v in out.items()if k!='projectionDigest'}));return out
def collect(current,fetcher=get,now=None):
 now=now or datetime.datetime.now(datetime.timezone.utc).isoformat();end=datetime.datetime.fromisoformat(now).year;start=current['periodRequest']['start'];ids=[s['indicatorId']for s in current['series']]
 def one(id):
  mu=f'https://api.worldbank.org/v2/sources/2/series/{id}/metadata?format=json';du=f'https://api.worldbank.org/v2/country/MY;SG;ID/indicator/{id}?format=json&date={start}:{end}&per_page=100';m,mh=fetcher(mu);d,dh=fetcher(du);
  if not isinstance(d,list)or len(d)<2 or(d[1]is not None and not isinstance(d[1],list)):raise ValueError('SOURCE_RESPONSE_SHAPE_INVALID')
  m={x['id']:x['value']for x in m.get('source',[{}])[0].get('concept',[{}])[0].get('variable',[{}])[0].get('metatype',[])};rows=d[1]if isinstance(d,list)and len(d)>1 and isinstance(d[1],list)else[]
  if not all(r['indicator']['id']==id and r['countryiso3code']in ['MYS','SGP','IDN']and start<=int(r['date'])<=end for r in rows):raise ValueError('SOURCE_IDENTITY_MISMATCH')
  licensed=m.get('License_Type')=='CC BY-4.0';return {'indicatorId':id,'metadataUrl':mu,'metadataSha256':mh,'dataUrl':du,'dataSha256':dh,'retrievedAt':now,'sourceUpdatedAt':d[0].get('lastupdated')if isinstance(d,list)else None,'metadata':{k:m.get(k)for k in ['IndicatorName','Longdefinition','Shortdefinition','Source','Periodicity','Unitofmeasure','Limitationsandexceptions','Statisticalconceptandmethodology','License_Type','License_URL','Referenceperiod']},'licenseStatus':'INDICATOR_CC_BY_4_0_VERIFIED'if licensed else'RIGHTS_PENDING','observations':[{'countryCode':r['countryiso3code'],'countryCodeAlpha2':r['country']['id'],'period':int(r['date']),'value':r['value']if licensed else None,'qualityState':'OBSERVED'if licensed and isinstance(r['value'],(int,float))else'MISSING'if licensed else'RIGHTS_PENDING','sourceUnit':r.get('unit')or None,'decimal':r.get('decimal')}for r in rows]}
 series=[];failures=[]
 with concurrent.futures.ThreadPoolExecutor(max_workers=3)as pool:
  for id,result in zip(ids,pool.map(one,ids)):series.append(result)
 iu='https://api.worldbank.org/v2/country/MY;SG;ID?format=json&per_page=10';identity,ih=fetcher(iu);countries=[{k:r.get(k)for k in ['id','iso2Code','name','region','capitalCity','longitude','latitude']}for r in identity[1]]
 out={'schemaVersion':'WORLD_PUBLIC_COUNTRY_EVIDENCE_R1','owner':'WORLD_EVIDENCE','collectionMode':'EXPLICIT_MANUAL_REFRESH_CANDIDATE','retrievedAt':now,'periodRequest':{'start':start,'end':end},'identitySource':{'url':iu,'sha256':ih,'countries':countries},'series':series,'sourceFailures':failures,'paidProviderCalls':0,'productionWrites':0,'automaticRefreshEnabled':False};out['projectionDigest']=digest(canonical(out));return out
def write_atomic_bytes(path,raw):
 path.parent.mkdir(parents=True,exist_ok=True);tmp=path.with_suffix(path.suffix+'.pending');tmp.write_bytes(raw);os.replace(tmp,path)
def write_atomic(path,value):
 write_atomic_bytes(path,(json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode())
def prepare_recovery(root,work_dir):
 work_dir.mkdir(parents=True,exist_ok=True);journal=work_dir/'world-country-refresh-transaction.json'
 if journal.exists()and json.loads(journal.read_text())['state']=='PREPARED':raise ValueError('UNRESOLVED_LOCAL_RECOVERY_JOURNAL')
 records=[]
 for rel in [POINTER,STATUS,'content/civilization-atlas/reconfiguration/world-observation-projection-v1.json']:
  path=checked_path(root,rel);raw=path.read_bytes()if path.exists()else None
  records.append({'path':rel,'sha256':digest(raw)if raw is not None else None,'base64':base64.b64encode(raw).decode()if raw is not None else None})
 ref=load_active(root)[0];value={'state':'PREPARED','root':str(root.resolve()),'previousSourceVersion':ref.get('sourceVersion'),'candidateSourceVersion':None,'records':records};write_atomic(journal,value);return journal
def recover_local(root,journal):
 value=json.loads(journal.read_text());allowed=[POINTER,STATUS,'content/civilization-atlas/reconfiguration/world-observation-projection-v1.json']
 if value['state']!='PREPARED'or value['root']!=str(root.resolve()):raise ValueError('RECOVERY_IDENTITY_INVALID')
 if(checked_path(root,'.tmp/world-country-refresh.lock')).exists():raise ValueError('VERIFY_STOPPED_OWNER_AND_STALE_LOCK_BEFORE_RECOVERY')
 current=load_active(root)[0]
 if current.get('sourceVersion')not in [value['previousSourceVersion'],value['candidateSourceVersion']]:raise ValueError('RECOVERY_WOULD_OVERWRITE_ANOTHER_SOURCE_VERSION')
 if sorted(r['path']for r in value['records'])!=sorted(allowed):raise ValueError('RECOVERY_PATH_SCOPE_INVALID')
 for record in value['records']:
  if record['base64']is None:raise ValueError('RECOVERY_ABSENT_PREDECESSOR_REQUIRES_OWNER_REVIEW')
  raw=base64.b64decode(record['base64']);
  if digest(raw)!=record['sha256']:raise ValueError('RECOVERY_RECEIPT_DIGEST_INVALID')
 # Validate all receipts before the first write; restore source pointer and paired projection atomically per file.
 for record in value['records']:write_atomic_bytes(checked_path(root,record['path']),base64.b64decode(record['base64']))
 value['state']='RECOVERED';write_atomic(journal,value);return {'status':'PREDECESSOR_PAIR_RECOVERED','sourceVersion':value['previousSourceVersion']}
def apply_candidate(root,candidate,apply=False,admitter=None,before_promote=None):
 ref,current,raw=load_active(root);validate(candidate,[s['indicatorId']for s in current['series']]);validate_scope(current,candidate);sig=signature(candidate);old_sig=signature(current);delta=changes(current,candidate);result={'mode':'LOCAL_MANUAL_ONLY','status':'UNCHANGED'if sig==old_sig else'CHANGED_CANDIDATE','contentSignature':sig,'previousSnapshotPath':ref['snapshotPath'],'previousSha256':digest(raw),'changes':delta,'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False,'productionWrites':0,'providerCalls':0}
 if sig==old_sig:
  if apply:
   if admitter:admitter(candidate)
   write_atomic(checked_path(root,STATUS),{'schemaVersion':'WORLD_COUNTRY_REFRESH_STATUS_V1','status':'SUCCESS','checkedAt':candidate['retrievedAt'],'activeSourceVersion':current['projectionDigest'],'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False})
  return result
 candidate={**candidate,'predecessorSnapshot':{'path':ref['snapshotPath'],'sha256':digest(raw),'projectionDigest':current['projectionDigest']},'contentSignature':sig};candidate['projectionDigest']=digest(canonical({k:v for k,v in candidate.items()if k!='projectionDigest'}))
 if not apply:return result
 if admitter:admitter(candidate)
 target='content/world/world-country-public-evidence-r2-'+sig[:16]+'.json';path=checked_path(root,target);body=(json.dumps(candidate,ensure_ascii=False,indent=2)+'\n').encode()
 if path.exists()and path.read_bytes()!=body:raise ValueError('IMMUTABLE_SNAPSHOT_COLLISION')
 if not path.exists():path.write_bytes(body)
 finish=before_promote(candidate,target)if before_promote else None
 pointer={'schemaVersion':'WORLD_COUNTRY_EVIDENCE_POINTER_V1','owner':'WORLD_EVIDENCE','snapshotPath':target,'sha256':digest(body),'contentSignature':sig,'sourceVersion':candidate['projectionDigest'],'lastSuccessfulSourceCheckAt':candidate['retrievedAt'],'publicationStatus':'LOCAL_CANDIDATE_HUMAN_PENDING','automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False,'previousSnapshot':{'path':ref['snapshotPath'],'sha256':digest(raw)}};write_atomic(checked_path(root,STATUS),{'schemaVersion':'WORLD_COUNTRY_REFRESH_STATUS_V1','status':'UPDATING','automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False});write_atomic(checked_path(root,POINTER),pointer)
 if finish:finish()
 write_atomic(checked_path(root,STATUS),{'schemaVersion':'WORLD_COUNTRY_REFRESH_STATUS_V1','status':'SUCCESS','checkedAt':candidate['retrievedAt'],'activeSourceVersion':candidate['projectionDigest'],'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False});result.update({'status':'LOCAL_SUCCESSOR_APPLIED','snapshotPath':target,'sha256':digest(body)});return result
def collect_global_scope(current,work_dir,node='node',fetcher=get):
 """Bounded, manual extension of the existing World Evidence snapshot owner.
 Country and aggregate identities remain distinct. Raw page digests and metadata
 accompany compact country shards; no credentials, scheduler or model is used.
 """
 now=datetime.datetime.now(datetime.timezone.utc).isoformat();end=datetime.datetime.now(datetime.timezone.utc).year
 directory=json.loads((ROOT/'content/civilization-atlas/geography/world-selection-geometry-r2.json').read_text(encoding='utf-8'))['countryDirectory']['countries']
 definitions=json.loads(subprocess.check_output([node,'--input-type=module','-e',"import {WORLD_BANK_INDICATORS as d} from './functions/_lib/world-bank-observations.js'; console.log(JSON.stringify(d));"],cwd=ROOT))
 work_dir.mkdir(parents=True,exist_ok=True)
 catalog_url='https://api.worldbank.org/v2/country?format=json&per_page=400'
 catalog,catalog_sha=fetcher(catalog_url)
 if not isinstance(catalog,list)or len(catalog)!=2 or not isinstance(catalog[1],list)or catalog[0].get('pages')!=1:raise ValueError('GLOBAL_SOURCE_IDENTITY_CATALOG_INVALID')
 source_countries=[r for r in catalog[1]if r.get('region',{}).get('value')!='Aggregates'];aggregates=[r for r in catalog[1]if r.get('region',{}).get('value')=='Aggregates']
 source_by_id={r['id']:r for r in catalog[1]};canonical_ids={r['id']for r in directory};allowed_ids=canonical_ids|{r['id']for r in aggregates}
 identities=[{**r,'sourceEntityClass':'REPORTING_ECONOMY_COUNTRY_OR_TERRITORY'}for r in source_countries if r['id']in canonical_ids]
 if not {r['id']for r in current['identitySource']['countries']}.issubset({r['id']for r in identities}):raise ValueError('GLOBAL_IDENTITY_EXTENSION_MUST_RETAIN_PREVIOUS_IDENTITIES')
 def read_one(item):
  indicator,definition=item;receipt={'indicatorId':indicator,'retrievedAt':now,'requests':[]};old=next((s for s in current['series']if s['indicatorId']==indicator),{})
  cache=work_dir/('batch-'+indicator+'.json')
  if cache.exists():
   saved=json.loads(cache.read_text(encoding='utf-8'))
   if saved.get('retrievedAt','')[:10]==now[:10]and saved.get('indicatorId')==indicator and saved.get('readStatus')=='SUCCESS':return saved
  mu=f'https://api.worldbank.org/v2/sources/2/series/{indicator}/metadata?format=json';url=f'https://api.worldbank.org/v2/country/all/indicator/{indicator}?format=json&per_page=20000'
  meta=old.get('metadata',{});mh=old.get('metadataSha256')
  try:
   raw_meta,mh=fetcher(mu);receipt['requests'].append({'url':mu,'sha256':mh})
   meta={x['id']:x['value']for x in raw_meta.get('source',[{}])[0].get('concept',[{}])[0].get('variable',[{}])[0].get('metatype',[])}
   if meta.get('License_Type')!='CC BY-4.0':raise ValueError('INDICATOR_SPECIFIC_REUSE_RIGHTS_NOT_VERIFIED')
   rows=[];hashes=[];updated=None;windows=[];anomalies=[]
   for range_start in [1960]:
    range_end=end;window_url=url;page=1;window_hashes=[]
    while True:
     page_url=window_url if page==1 else window_url+'&page='+str(page)
     data,dh=fetcher(page_url);receipt['requests'].append({'url':page_url,'sha256':dh})
     if not isinstance(data,list)or len(data)!=2 or not isinstance(data[0],dict)or not isinstance(data[1],list):raise ValueError('SOURCE_ERROR_RESPONSE:'+json.dumps(data)[:350])
     if str(data[0].get('sourceid'))!='2':raise ValueError('SOURCE_DATASET_NOT_WORLD_DEVELOPMENT_INDICATORS')
     pages=int(data[0].get('pages',0))
     if pages<1 or pages>2:raise ValueError('GLOBAL_SOURCE_PAGE_BUDGET')
     updated=data[0].get('lastupdated');hashes.append(dh);window_hashes.append(dh)
     for row in data[1]:
      code=row.get('countryiso3code');year=int(row['date'])
      if code not in allowed_ids:continue
      if year<1960 or year>end:continue
      if row.get('indicator',{}).get('id')!=indicator or code not in source_by_id or not range_start<=year<=range_end:raise ValueError('SOURCE_ROW_IDENTITY_OR_PERIOD_MISMATCH')
      value=row.get('value')
      if value is not None and(type(value)not in(int,float)or not math.isfinite(value)):raise ValueError('SOURCE_NONFINITE_NUMBER')
      minimum=definition.get('minimum',-100 if indicator in ['NY.GDP.MKTP.KD.ZG','FP.CPI.TOTL.ZG']else None)
      anomaly=value is not None and minimum is not None and value<minimum
      if anomaly:anomalies.append({'countryCode':code,'period':year,'sourceValue':value,'reason':'SERIES_RANGE_REQUIRES_SOURCE_REVIEW','minimum':minimum})
      rows.append({'countryCode':code,'countryCodeAlpha2':row.get('country',{}).get('id'),'period':year,'value':value,'qualityState':'MISSING'if value is None else'SOURCE_RANGE_REVIEW'if anomaly else'OBSERVED','sourceUnit':row.get('unit')or None,'decimal':row.get('decimal'),'sourceStatus':row.get('obs_status')or None,'footnote':row.get('footnote')or None,'sourceReturnedObservation':True})
     if page>=pages:break
     page+=1
    windows.append({'start':range_start,'end':range_end,'url':window_url,'pageDigests':window_hashes})
   keys=[(r['countryCode'],r['period'])for r in rows]
   if len(keys)!=len(set(keys)):raise ValueError('DUPLICATE_SOURCE_ENTITY_PERIOD')
   result={**old,'indicatorId':indicator,'metadata':meta,'metadataSha256':mh,'metadataUrl':mu,'dataUrl':windows[-1]['url'],'dataWindows':windows,'dataSha256':hashes[0]if len(hashes)==1 else digest(canonical(hashes)),'dataPageDigests':hashes,'observations':rows,'sourceAnomalies':anomalies,'readStatus':'SUCCESS','readError':None,'retrievedAt':now,'validatedAt':now,'sourceUpdatedAt':updated,'licenseStatus':'INDICATOR_CC_BY_4_0_VERIFIED','sourceReceipt':receipt}
  except Exception as error:
   first_error=str(error);result=None
   # Official same-indicator DS2 download, not a different definition or third-party mirror.
   if meta.get('License_Type')=='CC BY-4.0':
    try:
     bulk_url=f'https://api.worldbank.org/v2/country/all/indicator/{indicator}?downloadformat=csv'
     with urllib.request.urlopen(urllib.request.Request(bulk_url,headers={'User-Agent':'PHIOS-World-Evidence/1','Accept':'application/zip'}),timeout=35)as response:
      raw=response.read(10_000_001)
      if not response.geturl().startswith('https://api.worldbank.org/')or len(raw)>10_000_000 or not raw.startswith(b'PK'):raise ValueError('OFFICIAL_BULK_RESPONSE_REJECTED')
     dh=digest(raw);receipt['requests'].append({'url':bulk_url,'sha256':dh,'format':'WORLD_BANK_OFFICIAL_DS2_CSV_ZIP'})
     with zipfile.ZipFile(io.BytesIO(raw))as archive:
      entries=archive.infolist()
      if len(entries)>5 or sum(f.file_size for f in entries)>20_000_000:raise ValueError('OFFICIAL_BULK_EXPANSION_BOUND')
      data_file=next(f for f in entries if f.filename.startswith('API_'+indicator+'_DS2_')and f.filename.endswith('.csv'))
      text=archive.read(data_file).decode('utf-8-sig');lines=text.splitlines();header=next(i for i,line in enumerate(lines)if line.startswith('"Country Name","Country Code"'))
      updated=next((next(csv.reader([line]))[1]for line in lines[:header]if line.startswith('"Last Updated Date"')),None)
      rows=[];anomalies=[]
      for row in csv.DictReader(io.StringIO('\n'.join(lines[header:]))):
       code=row['Country Code']
       if code not in allowed_ids:continue
       if row['Indicator Code']!=indicator or code not in source_by_id:raise ValueError('OFFICIAL_BULK_IDENTITY_MISMATCH')
       for key,value in row.items():
        if not key or not re.fullmatch(r'\d{4}',key)or not 1960<=int(key)<=end:continue
        n=float(value)if value else None
        if n is not None and not math.isfinite(n):raise ValueError('OFFICIAL_BULK_NONFINITE')
        minimum=definition.get('minimum',-100 if indicator in ['NY.GDP.MKTP.KD.ZG','FP.CPI.TOTL.ZG']else None);anomaly=n is not None and minimum is not None and n<minimum
        if anomaly:anomalies.append({'countryCode':code,'period':int(key),'sourceValue':n,'reason':'SERIES_RANGE_REQUIRES_SOURCE_REVIEW','minimum':minimum})
        rows.append({'countryCode':code,'countryCodeAlpha2':source_by_id[code].get('iso2Code'),'period':int(key),'value':n,'qualityState':'MISSING'if n is None else'SOURCE_RANGE_REVIEW'if anomaly else'OBSERVED','sourceUnit':None,'decimal':None,'sourceStatus':None,'footnote':None,'sourceReturnedObservation':True})
     if not rows:raise ValueError('OFFICIAL_BULK_EMPTY_SOURCE')
     result={**old,'indicatorId':indicator,'metadata':meta,'metadataSha256':mh,'metadataUrl':mu,'dataUrl':bulk_url,'dataSha256':dh,'dataPageDigests':[dh],'dataWindows':[{'start':1960,'end':end,'url':bulk_url,'pageDigests':[dh]}],'observations':rows,'sourceAnomalies':anomalies,'readStatus':'SUCCESS','readError':None,'readWarning':'JSON_ENDPOINT_FAILED_OFFICIAL_DS2_CSV_USED','jsonEndpointFailure':first_error,'retrievedAt':now,'validatedAt':now,'sourceUpdatedAt':updated,'licenseStatus':'INDICATOR_CC_BY_4_0_VERIFIED','sourceReceipt':receipt}
    except Exception as bulk_error:first_error+='; OFFICIAL_BULK:'+str(bulk_error)
   if result is None:result={**old,'indicatorId':indicator,'observations':[],'metadata':meta,'metadataSha256':mh,'metadataUrl':mu,'readStatus':'SOURCE_READ_FAILED','readError':first_error,'retrievedAt':now,'validatedAt':None,'licenseStatus':'INDICATOR_CC_BY_4_0_VERIFIED'if meta.get('License_Type')=='CC BY-4.0'else'RIGHTS_PENDING','dataUrl':url,'dataSha256':old.get('dataSha256'),'sourceUpdatedAt':old.get('sourceUpdatedAt'),'sourceReceipt':receipt,'lastKnownGoodSnapshot':current.get('runtimeSourceMeta',{}).get('snapshotPath')}
  write_atomic(cache,result);print(json.dumps({'indicator':indicator,'state':result['readStatus'],'observations':len(result['observations']),'error':result.get('readError')}),flush=True);return result
 with concurrent.futures.ThreadPoolExecutor(max_workers=3)as pool:series=list(pool.map(read_one,definitions.items()))
 return {**current,'schemaVersion':'WORLD_PUBLIC_COUNTRY_EVIDENCE_R1','owner':'WORLD_EVIDENCE','collectionMode':'EXPLICIT_MANUAL_GLOBAL_REGISTERED_SOURCE_SCOPE','retrievedAt':now,'validatedAt':now,'periodRequest':{'start':2015,'end':end},'observationArchiveRange':{'start':1960,'end':end},'identitySource':{'url':catalog_url,'sha256':catalog_sha,'countries':identities,'aggregates':aggregates,'directoryEntries':len(directory),'unmatchedDirectoryIds':sorted(canonical_ids-{r['id']for r in identities})},'series':series,'sourceFailures':[{'indicatorId':s['indicatorId'],'state':s['readStatus'],'reason':s['readError']}for s in series if s['readStatus']!='SUCCESS'],'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False,'paidProviderCalls':0,'productionWrites':0}

def stage_global_scope(root,candidate,apply=False):
 """Same snapshot/pointer contract, country-sharded storage and atomic pointer.
 Partial source failures are explicit; successful unrelated series survive.
 """
 old_ref,old,old_bytes=load_active(root);candidate=copy.deepcopy({k:v for k,v in candidate.items()if k not in ['contentSignature','predecessorSnapshot','projectionDigest']})
 for series in candidate['series']:
  if series.get('readStatus')=='SUCCESS':
   if series.get('licenseStatus')!='INDICATOR_CC_BY_4_0_VERIFIED'or series.get('metadata',{}).get('License_Type')!='CC BY-4.0'or not re.fullmatch('[a-f0-9]{64}',series.get('dataSha256','')):raise ValueError('GLOBAL_SOURCE_ADMISSION_REQUIRED')
   seen=set()
   for row in series['observations']:
    key=(row.get('countryCode'),row.get('period'))
    if key in seen or not re.fullmatch('[A-Z0-9]{3}',str(key[0]))or not isinstance(key[1],int)or not 1960<=key[1]<=datetime.datetime.now(datetime.timezone.utc).year:raise ValueError('GLOBAL_SOURCE_ROW_INVALID')
    seen.add(key);value=row.get('value')
    if value is not None and(type(value)not in(int,float)or not math.isfinite(value)):raise ValueError('GLOBAL_SOURCE_NUMBER_INVALID')
  if series.get('readStatus')!='SUCCESS':
   prior=next((s for s in old['series']if s['indicatorId']==series['indicatorId']),{})
   series['lastKnownGoodSource']={'snapshotPath':old_ref['snapshotPath'],'sha256':old_ref['sha256'],'indicatorId':series['indicatorId'],'state':'ARCHIVED_NOT_CURRENT'}if prior.get('readStatus')=='SUCCESS'else prior.get('lastKnownGoodSource',{'state':'NO_PREVIOUS_VERIFIED_SERIES'})
 signature_value=signature(candidate);candidate['contentSignature']=signature_value
 source_states=lambda d:[(s['indicatorId'],s.get('readStatus'),s.get('readError'),s.get('licenseStatus'))for s in d['series']]
 if old_ref.get('contentSignature')==signature_value and old.get('sourceReview',{}).get('state')=='VALIDATED_RELEASE_CANDIDATE'and old.get('sourceReview',{}).get('projectionContractVersion')==2 and source_states(old)==source_states(candidate):
  if apply:write_atomic(checked_path(root,STATUS),{'schemaVersion':'WORLD_COUNTRY_REFRESH_STATUS_V1','status':'PARTIAL_SUCCESS'if candidate['sourceFailures']else'SUCCESS','checkedAt':candidate['retrievedAt'],'activeSourceVersion':old['projectionDigest'],'successfulIndicators':sum(s.get('readStatus')=='SUCCESS'for s in old['series']),'failedIndicators':candidate['sourceFailures'],'unchangedSourceVersion':True,'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False})
  return {'status':'UNCHANGED_GLOBAL_SOURCE_VERSION','snapshotPath':old_ref['snapshotPath'],'sha256':old_ref['sha256'],'sourceRows':sum(s['rows']for s in old.get('observationShards',[])),'successfulIndicators':sum(s.get('readStatus')=='SUCCESS'for s in old['series']),'sourceFailures':candidate['sourceFailures'],'providerCalls':0,'productionWrites':0,'productionAutomaticRefreshEnabled':False}
 candidate['predecessorSnapshot']={'path':old_ref['snapshotPath'],'sha256':digest(old_bytes),'projectionDigest':old.get('projectionDigest')}
 if old.get('predecessorSnapshot',{}).get('path')==old_ref['snapshotPath']:
  # Preserve the unpublished intermediate attempt without resetting any file.
  # The stable original source is verified independently and remains immutable.
  stable_ref=json.loads(subprocess.check_output(['git','show','HEAD:'+POINTER],cwd=root))
  stable_bytes=checked_path(root,stable_ref['snapshotPath']).read_bytes()
  if digest(stable_bytes)!=stable_ref['sha256']:raise ValueError('STABLE_SOURCE_ARCHIVE_DIGEST_MISMATCH')
  candidate['unpublishedAcquisitionAttempt']={'path':old_ref['snapshotPath'],'sha256':digest(old_bytes),'historyChainAccepted':False,'reason':'INTERMEDIATE_DATA_ONLY_FILENAME_COLLISION_PRESERVED_NOT_PUBLISHED'}
  candidate['predecessorSnapshot']={'path':stable_ref['snapshotPath'],'sha256':stable_ref['sha256'],'projectionDigest':stable_ref.get('sourceVersion')}
 by_country={}
 for series in candidate['series']:
  for row in series['observations']:
   by_country.setdefault(row['countryCode'],{}).setdefault(series['indicatorId'],[]).append([row['period'],row['value'],row.get('sourceUnit'),row.get('decimal'),row.get('sourceStatus'),row.get('footnote')])
 shards=[];coverage=[]
 for code,group in sorted(by_country.items()):
  body=canonical({'countryCode':code,'columns':['period','value','sourceUnit','decimal','sourceStatus','footnote'],'series':group});h=digest(body);path=f'content/world/observations/{code}-{h[:16]}.json'
  if len(body)>2_000_000:raise ValueError('COUNTRY_SHARD_SIZE_BOUND')
  if apply and not checked_path(root,path).exists():write_atomic_bytes(checked_path(root,path),body)
  shards.append({'countryCode':code,'path':path,'sha256':h,'rows':sum(len(r)for r in group.values())})
  coverage.append({'countryCode':code,'indicators':[{'indicatorId':id,'rows':len(rows),'values':sum(r[1]is not None and not any(a['countryCode']==code and a['period']==r[0]for a in next(s for s in candidate['series']if s['indicatorId']==id).get('sourceAnomalies',[]))for r in rows),'firstYear':min((r[0]for r in rows if r[1]is not None and not any(a['countryCode']==code and a['period']==r[0]for a in next(s for s in candidate['series']if s['indicatorId']==id).get('sourceAnomalies',[]))),default=None),'latestYear':max((r[0]for r in rows if r[1]is not None and not any(a['countryCode']==code and a['period']==r[0]for a in next(s for s in candidate['series']if s['indicatorId']==id).get('sourceAnomalies',[]))),default=None),'latest':next(({'year':r[0],'value':r[1]}for r in sorted(rows,reverse=True)if r[1]is not None and not any(a['countryCode']==code and a['period']==r[0]for a in next(s for s in candidate['series']if s['indicatorId']==id).get('sourceAnomalies',[]))),None)}for id,rows in group.items()]})
 for s in candidate['series']:s['observations']=[]
 candidate['storage']='COUNTRY_COLUMNAR_SHARDS_V1';candidate['observationShards']=shards;candidate['coverageMatrix']=coverage
 candidate['sourceReview']={'projectionContractVersion':2,'state':'VALIDATED_RELEASE_CANDIDATE','purpose':'PUBLIC_DATED_SOURCE_READING','providerCostsGranted':False,'privateUseGranted':False,'rightsBasis':'PER_INDICATOR_WORLD_BANK_METADATA_CC_BY_4_0','productionDeployed':False}
 candidate['projectionDigest']=digest(canonical(candidate));body=canonical(candidate);h=digest(body);path='content/world/world-country-public-evidence-r2-'+h[:16]+'.json'
 status={'schemaVersion':'WORLD_COUNTRY_REFRESH_STATUS_V1','status':'PARTIAL_SUCCESS'if candidate['sourceFailures']else'SUCCESS','checkedAt':candidate['retrievedAt'],'activeSourceVersion':candidate['projectionDigest'],'successfulIndicators':sum(s['readStatus']=='SUCCESS'for s in candidate['series']),'failedIndicators':candidate['sourceFailures'],'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False}
 pointer={'schemaVersion':'WORLD_COUNTRY_EVIDENCE_POINTER_V1','owner':'WORLD_EVIDENCE','snapshotPath':path,'sha256':h,'contentSignature':signature_value,'sourceVersion':candidate['projectionDigest'],'lastSuccessfulSourceCheckAt':candidate['retrievedAt'],'publicationStatus':'LOCAL_VALIDATED_RELEASE_CANDIDATE','automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False,'previousSnapshot':{'path':old_ref['snapshotPath'],'sha256':digest(old_bytes)}}
 if apply:
  target=checked_path(root,path)
  if target.exists()and digest(target.read_bytes())!=h:raise ValueError('IMMUTABLE_GLOBAL_SNAPSHOT_COLLISION')
  if not target.exists():write_atomic_bytes(target,body)
  write_atomic(checked_path(root,STATUS),status);write_atomic(checked_path(root,POINTER),pointer)
 return {'status':'LOCAL_GLOBAL_CANDIDATE_STAGED'if apply else'GLOBAL_CANDIDATE_VALIDATED','snapshotPath':path,'sha256':h,'directoryEntries':candidate['identitySource']['directoryEntries'],'sourceReportingIdentities':len(candidate['identitySource']['countries']),'sourceAggregates':len(candidate['identitySource']['aggregates']),'entitiesWithShards':len(shards),'sourceRows':sum(s['rows']for s in shards),'successfulIndicators':status['successfulIndicators'],'sourceFailures':candidate['sourceFailures'],'productionAutomaticRefreshEnabled':False,'providerCalls':0,'productionWrites':0}

def refresh_national_source_versions(root,work_dir,apply=False):
 """Refresh only the two already registered Malaysian source versions.
 Legacy observations and definitions remain available to their original reader.
 """
 import html
 file=root/'content/world/world-evidence-observations-v1.json';original=file.read_bytes();snapshot=json.loads(original);now=datetime.datetime.now(datetime.timezone.utc).isoformat();receipts=[]
 fixed={'MY_CPI':('https://storage.dosm.gov.my/cpi/cpi_2d.csv','https://open.dosm.gov.my/data-catalogue/cpi_headline',['creative commons attribution 4.0','2010 = 100'],'index'), 'MY_OPR':('https://data.bnm.gov.my/dataset/opr_decisions.csv','https://data.bnm.gov.my/terms-of-use',['use the data for commercial and non-commercial purposes','source: bank negara malaysia'],'opr')}
 def read(url):
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'PHIOS-World-Evidence/1'}),timeout=30)as response:
   body=response.read(2_000_001)
   if response.geturl()!=url or len(body)>2_000_000:raise ValueError('NATIONAL_SOURCE_URL_OR_SIZE_REJECTED')
   return body
 work_dir.mkdir(parents=True,exist_ok=True)
 for id,(url,rights_url,clauses,column)in fixed.items():
  prior=snapshot.get('sourceVersions',{}).get(id)
  if not prior or prior['definition']['sourceUrls']!=[url]or prior['definition']['rightsUrl']!=rights_url:raise ValueError('NATIONAL_SOURCE_NOT_REGISTERED')
  try:
   rights=read(rights_url);text=re.sub('<[^>]+>',' ',rights.decode('utf-8'));text=re.sub(r'\s+',' ',html.unescape(text)).lower()
   if not all(clause in text for clause in clauses):raise ValueError('NATIONAL_RIGHTS_REVIEW_REQUIRED')
   raw=read(url);h=digest(raw);records=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))));obs=[]
   for r in records:
    if id=='MY_CPI'and r.get('division')!='overall':continue
    date=datetime.date.fromisoformat(r['date']);n=float(r[column])
    if date>datetime.datetime.now(datetime.timezone.utc).date()or not math.isfinite(n)or n<0:raise ValueError('NATIONAL_VALUE_OR_PERIOD_REQUIRES_REVIEW')
    d=prior['definition'];obs.append({'seriesId':id,'countryCode':'MYS','value':n,'unit':d['unit'],'frequency':d['frequency'],'periodStart':date.isoformat(),'periodEnd':None,'measurementDefinition':d['measurementDefinition'],'populationOrInstitutionCoverage':d['populationOrInstitutionCoverage'],'sourcePublisher':'Department of Statistics Malaysia'if id=='MY_CPI'else'Bank Negara Malaysia','sourceDataset':'DOSM cpi_2d overall'if id=='MY_CPI'else'BNM opr_decisions','sourceUrl':url,'observationPeriod':date.strftime('%Y-%m')if id=='MY_CPI'else date.isoformat(),'publishedAt':None,'retrievedAt':now,'sourceVersion':'SHA256:'+h,'rawArtifactHash':h,'rawLocator':('division=overall;'if id=='MY_CPI'else'')+'date='+r['date']+';column='+column,'transformationId':'identity','licenseState':d['licenseState'],'qualityState':'OBSERVED','nullReason':None})
   if not obs or len({r['observationPeriod']for r in obs})!=len(obs):raise ValueError('NATIONAL_DUPLICATE_OR_EMPTY_PERIODS')
   current=copy.deepcopy(prior);current.update({'vintage':now,'observations':obs});current['definition']['allowedRawHashes']=[h];current['sourceRights'].update({'documentSHA256':digest(rights),'verifiedAt':now});current['predecessorSourceSHA256']=prior['definition']['allowedRawHashes'][0];snapshot['sourceVersions'][id]=current
   write_atomic_bytes(work_dir/(id+'-source.csv'),raw);receipts.append({'seriesId':id,'state':'VALIDATED_DATED_PUBLIC_SOURCE','rows':len(obs),'latestPeriod':obs[-1]['observationPeriod'],'rawSHA256':h,'rightsSHA256':digest(rights),'sourceUrl':url,'rightsUrl':rights_url})
  except Exception as e:receipts.append({'seriesId':id,'state':'FAILED_PREVIOUS_VERSION_RETAINED','error':str(e),'previousSourceSHA256':prior['definition']['allowedRawHashes'][0]})
 if snapshot['observations']!=json.loads(original)['observations']:raise ValueError('LEGACY_OBSERVATIONS_MUST_REMAIN_UNCHANGED')
 if apply:write_atomic(file,snapshot)
 result={'owner':'EXISTING_WORLD_EVIDENCE','scope':'TWO_REGISTERED_NATIONAL_SOURCE_VERSIONS','rows':receipts,'legacyRowsUnchanged':True,'productionWrites':0,'providerCalls':0,'automaticRefreshEnabled':False};write_atomic(work_dir/'NATIONAL-REFRESH-RECEIPT.json',result);return result

if __name__=='__main__':
 if '--national-supplement'in sys.argv:
  parser=argparse.ArgumentParser();parser.add_argument('--national-supplement',action='store_true');parser.add_argument('--apply-local',action='store_true');parser.add_argument('--work-dir',type=Path,required=True);args=parser.parse_args();lock=ROOT/'.tmp/world-country-refresh.lock';lock.parent.mkdir(parents=True,exist_ok=True);fd=None
  try:
   fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);print(json.dumps(refresh_national_source_versions(ROOT,args.work_dir,args.apply_local)))
  finally:
   if fd is not None:os.close(fd);lock.unlink(missing_ok=True)
  raise SystemExit(0)
 if '--global-scope'in sys.argv:
  parser=argparse.ArgumentParser();parser.add_argument('--global-scope',action='store_true');parser.add_argument('--apply-local',action='store_true');parser.add_argument('--work-dir',type=Path,required=True);parser.add_argument('--node',default='node');args=parser.parse_args()
  lock=ROOT/'.tmp/world-country-refresh.lock';lock.parent.mkdir(parents=True,exist_ok=True);fd=None
  try:
   fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);os.write(fd,str(os.getpid()).encode())
   _,active,_=load_active(ROOT);result=stage_global_scope(ROOT,collect_global_scope(active,args.work_dir,args.node),args.apply_local);write_atomic(args.work_dir/'GLOBAL-INGESTION-RECEIPT.json',result);print(json.dumps(result,ensure_ascii=False))
  finally:
   if fd is not None:os.close(fd);lock.unlink(missing_ok=True)
  raise SystemExit(0)
 # The historical collector has an explicitly bounded3-country scope. Never shrink an expanded current source.
 _active=load_active(ROOT)[1]
 if len(_active['identitySource']['countries'])>3 and '--full-scope'not in sys.argv:
  print(json.dumps({'status':'LEGACY_COLLECTOR_SCOPE_REJECTED_ACTIVE_SOURCE_UNCHANGED','required':'Use the explicit177-identity manual collector with current source validation; no automatic refresh.'}));raise SystemExit(2)
 parser=argparse.ArgumentParser();parser.add_argument('--candidate',type=Path);parser.add_argument('--apply-local',action='store_true');parser.add_argument('--full-scope',action='store_true');parser.add_argument('--work-dir',type=Path,default=Path(os.environ.get('PHIOS_QA_TEMP_ROOT','D:/PHIOS/QA-TEMP'))/'COUNTRY-WORLD-LIFE-R4');parser.add_argument('--node',default='node');args=parser.parse_args();lock=ROOT/'.tmp/world-country-refresh.lock';lock.parent.mkdir(parents=True,exist_ok=True);fd=None
 saved={};journal=None
 try:
  fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);os.write(fd,str(os.getpid()).encode());saved={rel:(checked_path(ROOT,rel).read_bytes()if checked_path(ROOT,rel).exists()else None)for rel in [POINTER,STATUS,'content/civilization-atlas/reconfiguration/world-observation-projection-v1.json']};ref,current,raw=load_active(ROOT);candidate=json.loads(args.candidate.read_text(encoding='utf-8'))if args.candidate else collect_full_scope(current)if args.full_scope else collect(current)
  def admit(value):
   args.work_dir.mkdir(parents=True,exist_ok=True);path=args.work_dir/'world-country-refresh-candidate.json';path.write_bytes((json.dumps(value,ensure_ascii=False)+'\n').encode());subprocess.run([args.node,'--import','./scripts/lib/pages-json-import-preload.mjs','scripts/validate-world-country-refresh.mjs',str(path)],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
  if args.apply_local:journal=prepare_recovery(ROOT,args.work_dir)
  def prepare_pair(value,target):
   entry=json.loads(journal.read_text());entry['candidateSourceVersion']=value['projectionDigest'];write_atomic(journal,entry)
   staged=args.work_dir/'world-country-p2-candidate.json';subprocess.run([args.node,'--import','./scripts/lib/pages-json-import-preload.mjs','scripts/build-world-country-observation-p2.mjs','--source',str(checked_path(ROOT,target)),'--output',str(staged)],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
   body=staged.read_bytes()
   if json.loads(body)['sourceVersion']!=value['projectionDigest']:raise ValueError('PAIRED_PROJECTION_VERSION_MISMATCH')
   return lambda:write_atomic_bytes(checked_path(ROOT,'content/civilization-atlas/reconfiguration/world-observation-projection-v1.json'),body)
  result=apply_candidate(ROOT,candidate,args.apply_local,admit,prepare_pair if args.apply_local else None)
  if journal:
   entry=json.loads(journal.read_text());entry['state']='COMPLETE';write_atomic(journal,entry)
  print(json.dumps(result,ensure_ascii=False));raise SystemExit(0)
 except Exception as error:
  if args.apply_local and fd is not None:
   for rel,body in saved.items():
    target=checked_path(ROOT,rel)
    if body is not None:write_atomic_bytes(target,body)
    elif target.exists():target.unlink()
   write_atomic(checked_path(ROOT,STATUS),{'schemaVersion':'WORLD_COUNTRY_REFRESH_STATUS_V1','status':'FAILED','checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'error':'REFRESH_FAILED_ACTIVE_SNAPSHOT_PRESERVED','automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False})
   if journal:
    entry=json.loads(journal.read_text());entry['state']='ROLLED_BACK';write_atomic(journal,entry)
  print(json.dumps({'status':'FAILED_NO_ACTIVE_SNAPSHOT_OVERWRITE','error':str(error),'automaticRefreshEnabled':False,'productionAutomaticRefreshEnabled':False}));raise SystemExit(1)
 finally:
  if fd is not None:os.close(fd);lock.unlink(missing_ok=True)
