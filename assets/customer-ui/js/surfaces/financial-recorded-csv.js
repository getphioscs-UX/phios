// Browser-only import/export. Server draft validation remains authoritative.
export function parseRecordedFinancialCsv(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>100000)throw Error('CSV_SIZE');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c==='"'){if(cell||closed)throw Error('CSV_QUOTE');quoted=true;continue;}if(closed&&c!==','&&c!=='\r'&&c!=='\n')throw Error('CSV_QUOTE');
  if(c===','){row.push(cell);cell='';closed=false;}else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v!==''))rows.push(row);row=[];cell='';closed=false;}else cell+=c;
 }if(quoted)throw Error('CSV_QUOTE');if(cell||row.length){row.push(cell);rows.push(row);}
 const header=rows.shift();if(header?.join(',')!=='row_id,date,type,amount,currency,category,description'||!rows.length||rows.length>300)throw Error('CSV_HEADER');
 const ids=new Set();return rows.map(r=>{if(r.length!==7)throw Error('CSV_COLUMNS');const [id,date,kind,amount,currency,category,label]=r;if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)||ids.has(id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!['INCOME','EXPENSE','TRANSFER'].includes(kind)||!['MYR','USD','SGD','GBP','EUR','AUD','CNY','HKD','JPY'].includes(currency)||!/^\d{1,9}(?:\.\d{1,2})?$/.test(amount)||!label.trim()||label.length>200||category.length>80)throw Error('CSV_ROW');ids.add(id);const scale=currency==='JPY'?1:100,n=Number(amount)*scale,minor=Math.round(n);if(!Number.isSafeInteger(minor)||minor<=0||Math.abs(n-minor)>0.000001)throw Error('CSV_AMOUNT');return {id,date,kind,minor,currency,category,label,reviewed:false};});
}
export function recordedFinancialCsv(entries){const safe=v=>{let text=String(v??'');if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};return 'row_id,date,type,amount,currency,category,description\r\n'+entries.map(r=>[r.id,r.date,r.kind,(r.minor/(r.currency==='JPY'?1:100)).toFixed(r.currency==='JPY'?0:2),r.currency,r.category,r.label].map(safe).join(',')).join('\r\n')+'\r\n';}
