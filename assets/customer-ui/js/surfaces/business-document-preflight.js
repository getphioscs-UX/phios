// Local-only preflight: no upload, persistence, OCR, model or entitlement mutation.
import {readBusinessXlsx} from './business-xlsx-preflight.js';
const fail=code=>{throw Error(code);},decoder=new TextDecoder('utf-8',{fatal:true});
const limits={files:50,bytes:25000000,pages:800,rows:50000,cells:500000,text:10000000};
export function businessCsvRows(text){
 const rows=[];let row=[],cell='',quoted=false,closed=false,count=0;
 const add=()=>{row.push(cell);cell='';closed=false;if(++count>limits.cells)fail('SPREADSHEET_CELL_LIMIT');};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c==='"'){if(cell||closed)fail('CSV_QUOTE');quoted=true;}else if(c===',')add();else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;add();rows.push(row);row=[];if(rows.length>limits.rows)fail('SPREADSHEET_ROW_LIMIT');}else{if(closed)fail('CSV_QUOTE');cell+=c;}}
 if(quoted)fail('CSV_QUOTE');if(cell||row.length){add();rows.push(row);}if(rows.length>limits.rows)fail('SPREADSHEET_ROW_LIMIT');return rows;
}
export async function preflightBusinessDocument(file){
 if(!(file instanceof Blob)||file.size<1||file.size>limits.bytes)fail('FILE_SIZE_LIMIT');
 const name=String(file.name||''),extension=name.split('.').at(-1).toLowerCase(),data=new Uint8Array(await file.arrayBuffer());
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
 const result={name,bytes:data.length,fingerprint,format:null,pageCount:null,pages:[],spreadsheetRows:0,spreadsheetCells:0,pagesWithoutReadableText:0,ocrRequiredPages:null,uploaded:false,persisted:false,ocrCalls:0,providerCalls:0,sourceKind:'LOCAL_FILE_NOT_CUSTOMER_CONFIRMED_FACT'};
 if(extension==='pdf'){
  if(new TextDecoder().decode(data.slice(0,5))!=='%PDF-')fail('FILE_TYPE_MISMATCH');
  const pdfjs=await import('/assets/vendor/pdfjs/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/assets/vendor/pdfjs/pdf.worker.mjs';
  const task=pdfjs.getDocument({data,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,useWorkerFetch:false,stopAtErrors:true});let document;
  try{document=await task.promise;if(document.numPages>limits.pages)fail('DOCUMENT_PAGE_LIMIT');result.format='PDF';result.pageCount=document.numPages;let characters=0;
   for(let n=1;n<=document.numPages;n++){const page=await document.getPage(n),content=await page.getTextContent(),text=content.items.map(v=>v.str||'').join(' ').trim();characters+=text.length;if(characters>limits.text)fail('DOCUMENT_TEXT_LIMIT');result.pages.push({page:n,text,textLayerReadable:!!text,customerConfirmed:false});if(!text)result.pagesWithoutReadableText++;page.cleanup();}
  }finally{await task.destroy();}return result;
 }
 if(['txt','csv'].includes(extension)){
  if(data.includes(0))fail('TEXT_ENCODING_UNSUPPORTED');const text=decoder.decode(data).replace(/^\uFEFF/,'');if(text.length>limits.text)fail('DOCUMENT_TEXT_LIMIT');
  result.format=extension.toUpperCase();if(extension==='csv'){const rows=businessCsvRows(text);result.spreadsheetRows=rows.length;result.spreadsheetCells=rows.reduce((n,r)=>n+r.length,0);result.rows=rows;}else result.pages=[{page:null,text,textLayerReadable:!!text.trim(),customerConfirmed:false}];return result;
 }
 if(['png','jpg','jpeg','webp'].includes(extension)){
  const magic=extension==='png'?data[0]===137&&data[1]===80&&data[2]===78&&data[3]===71:extension==='webp'?new TextDecoder().decode(data.slice(0,4))==='RIFF'&&new TextDecoder().decode(data.slice(8,12))==='WEBP':data[0]===255&&data[1]===216&&data[2]===255;
  if(!magic)fail('FILE_TYPE_MISMATCH');const bitmap=await createImageBitmap(file);try{if(bitmap.width*bitmap.height>40000000)fail('IMAGE_DIMENSION_LIMIT');result.width=bitmap.width;result.height=bitmap.height;}finally{bitmap.close();}result.format='IMAGE';result.pageCount=1;result.pagesWithoutReadableText=1;return result;
 }
 if(extension==='xlsx'){const workbook=await readBusinessXlsx(data);result.format='XLSX';result.spreadsheetRows=workbook.rows;result.spreadsheetCells=workbook.cells;result.formulaCells=workbook.formulaCells;result.formulasExecuted=false;result.sheets=workbook.sheets;return result;}
 fail('FILE_TYPE_UNSUPPORTED');
}
export function installBusinessDocumentPreflight(host,{tr,esc}){
 const section=document.createElement('section');section.className='cx-card cx-stack';section.dataset.businessDocumentPreflight='';host.querySelector('.cx-container').append(section);let generation=0;
 function render(){section.innerHTML=`<h3>${esc(tr('Check a file on this device','在本设备预检文件'))}</h3><p>${esc(tr('PDF text layers, TXT, CSV and XLSX can be read locally. Images are checked but not sent for OCR. Nothing is uploaded or saved; extracted text still needs your review.','可在本地读取 PDF 文字层、TXT、CSV 和 XLSX；图片仅预检，不送交 OCR。文件不会上传或保存，提取文字仍须由你核对。'))}</p><input type="file" data-business-local-file accept=".pdf,.txt,.csv,.xlsx,.png,.jpg,.jpeg,.webp"><button type="button" class="cx-button cx-button--secondary" data-clear-business-file>${esc(tr('Clear local file result','清除本地文件结果'))}</button><p role="status" data-file-check-status></p><div data-business-file-result></div>`;
 section.querySelector('[data-business-local-file]').onchange=async e=>{const epoch=++generation,file=e.target.files?.[0],status=section.querySelector('[data-file-check-status]'),out=section.querySelector('[data-business-file-result]');out.replaceChildren();if(!file)return;status.textContent=tr('Checking locally…','正在本地预检…');try{const r=await preflightBusinessDocument(file);if(epoch!==generation)return;status.textContent=tr('Local preflight complete. No upload or paid processing occurred.','本地预检完成，未上传或执行收费处理。');out.innerHTML=`<p>${esc(r.name)} · ${esc(r.format)} · ${esc(r.pageCount??tr('Not paginated','无固定页码'))} ${esc(tr('pages','页'))} · ${r.pagesWithoutReadableText} ${esc(tr('pages without readable text; OCR need is not yet confirmed','页没有可读文字；是否需要 OCR 仍须确认'))}</p>${r.rows||r.sheets?`<p>${r.spreadsheetRows} ${esc(tr('rows','行'))} · ${r.spreadsheetCells} ${esc(tr('cells','单元格'))}</p>`:''}${r.formulaCells?`<p>${r.formulaCells} ${esc(tr('cached formula values; no formulas were executed. Review against the source.','个公式缓存值；未执行公式，请对照来源核实。'))}</p>`:''}${r.pages.filter(p=>p.text).slice(0,3).map(p=>`<details><summary>${esc(p.page?tr('Page ','第 ')+p.page:tr('Text','文字'))}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.text)}</pre></details>`).join('')}`;}catch(error){if(epoch!==generation)return;const unavailable=error.message==='XLSX_PREFLIGHT_NOT_AVAILABLE';status.textContent=unavailable?tr('XLSX checking is not available here yet. Export a readable CSV instead. Nothing was uploaded.','此处暂未开放 XLSX 预检，可导出为可读取 CSV；没有上传文件。'):tr('This file could not be safely read. Check its actual format, size, password protection and encoding. Nothing was uploaded.','无法安全读取此文件，请核实实际格式、大小、密码保护及编码；没有上传文件。');}finally{if(epoch===generation)e.target.value='';}};
 section.querySelector('[data-clear-business-file]').onclick=clear;}
 function clear(){generation++;render();}window.addEventListener('phios:account-logout',clear);window.addEventListener('pagehide',clear);render();return {clear,attach(nextHost){nextHost.querySelector('.cx-container').append(section);clear();}};
}
