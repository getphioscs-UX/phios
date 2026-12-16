// Bounded OOXML data reader. Does not evaluate formulas, macros or relationships.
const fail=()=>{throw Error('XLSX_STRUCTURE_OR_LIMIT');},utf8=new TextDecoder('utf-8',{fatal:true});
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc32=data=>{let crc=0xffffffff;for(const byte of data)crc=crcTable[(crc^byte)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;};
async function unzip(data){
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength),u16=n=>view.getUint16(n,true),u32=n=>view.getUint32(n,true);let end=-1;
 for(let n=data.length-22;n>=Math.max(0,data.length-65557);n--)if(u32(n)===0x06054b50&&n+22+u16(n+20)===data.length){end=n;break;}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))fail();const count=u16(end+10),directory=u32(end+16),directorySize=u32(end+12);if(count>2048||directory+directorySize!==end)fail();
 const entries=new Map();let cursor=directory,total=0;
 for(let i=0;i<count;i++){
  if(cursor+46>end||u32(cursor)!==0x02014b50)fail();const flags=u16(cursor+8),method=u16(cursor+10),crc=u32(cursor+16),compressed=u32(cursor+20),size=u32(cursor+24),nameLength=u16(cursor+28),extra=u16(cursor+30),comment=u16(cursor+32),offset=u32(cursor+42);
  if(cursor+46+nameLength+extra+comment>end||flags&1||![0,8].includes(method)||size>50000000||compressed>data.length||offset>=directory)fail();
  const name=utf8.decode(data.slice(cursor+46,cursor+46+nameLength));if(!name||name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||entries.has(name)||/vbaProject|macrosheet|\.exe$|\.js$/i.test(name))fail();
  total+=size;if(total>100000000)fail();entries.set(name,{offset,compressed,size,crc,method});cursor+=46+nameLength+extra+comment;
 }if(cursor!==end)fail();
 return async name=>{const e=entries.get(name);if(!e)return null;const n=e.offset;if(n+30>directory||u32(n)!==0x04034b50||u16(n+8)!==e.method||u16(n+6)&1)fail();const start=n+30+u16(n+26)+u16(n+28);if(start+e.compressed>directory||utf8.decode(data.slice(n+30,n+30+u16(n+26)))!==name)fail();const bytes=data.slice(start,start+e.compressed);let out=bytes;
  if(e.method===8){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let length=0;try{while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>e.size||length>50000000)fail();chunks.push(r.value);}}catch(error){await reader.cancel();throw error;}out=new Uint8Array(length);let p=0;for(const chunk of chunks){out.set(chunk,p);p+=chunk.length;}}
  if(out.length!==e.size||crc32(out)!==e.crc)fail();return out;};
}
const xml=data=>{if(!data)fail();const text=utf8.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(text))fail();const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))fail();return doc;};
const children=(root,name)=>Array.from(root.getElementsByTagNameNS('*',name));
export async function readBusinessXlsx(data){
 if(data.length<22||data[0]!==80||data[1]!==75)fail();const read=await unzip(data),workbook=xml(await read('xl/workbook.xml')),relations=xml(await read('xl/_rels/workbook.xml.rels')),types=xml(await read('[Content_Types].xml'));
 if(children(types,'Override').some(n=>/macroEnabled|vbaProject/i.test(n.getAttribute('ContentType')||'')))fail();
 const paths=new Map();for(const r of children(relations,'Relationship')){if(r.getAttribute('TargetMode')==='External')continue;const target=r.getAttribute('Target')||'';if(r.getAttribute('Type')?.endsWith('/worksheet')){const normalized=target.startsWith('/xl/')?target.slice(1):'xl/'+target;if(!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(normalized))fail();paths.set(r.getAttribute('Id'),normalized);}}
 const stringData=await read('xl/sharedStrings.xml'),strings=stringData?children(xml(stringData),'si').map(n=>children(n,'t').map(t=>t.textContent).join('')):[];if(strings.length>500000)fail();
 let rows=0,cells=0,formulaCells=0;const sheets=[];
 for(const sheet of children(workbook,'sheet')){const id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),path=paths.get(id);if(!path)fail();const source=xml(await read(path)),sheetRows=[];
  for(const row of children(source,'row')){if(++rows>50000||Number(row.getAttribute('r'))>50000)fail();const values=[];
   for(const c of children(row,'c')){if(++cells>500000)fail();const address=c.getAttribute('r')||'';if(!/^[A-Z]{1,3}[1-9]\d{0,4}$/.test(address))fail();let value=children(c,'v')[0]?.textContent??'',type=c.getAttribute('t')||'n';const formula=children(c,'f').length>0;if(formula)formulaCells++;
    if(type==='s'){if(!/^\d+$/.test(value)||Number(value)>=strings.length)fail();value=strings[Number(value)];}else if(type==='inlineStr')value=children(c,'t').map(n=>n.textContent).join('');
    values.push({address,value,type,cachedFormulaValue:formula,customerConfirmed:false});}
   sheetRows.push(values);
  }sheets.push({name:sheet.getAttribute('name')||'',rows:sheetRows});if(sheets.length>128)fail();
 }if(!sheets.length)fail();return {sheets,rows,cells,formulaCells,formulasExecuted:false,externalLinksFollowed:false};
}
