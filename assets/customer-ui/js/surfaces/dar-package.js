// Shared DAR Open XML packaging for private and temporary drafts.
const encoder=new TextEncoder();
function joinBytes(parts){
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let offset=0;for(const part of parts){out.set(part,offset);offset+=part.length;}
  return out;
}
export function xmlEscape(value) { return String(value).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])); }

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=(c&1)?0xEDB88320^(c>>>1):(c>>>1); table[n]=c>>>0; }
  return table;
})();
function crc32(buffer){ let c=0xFFFFFFFF; for(const byte of buffer) c=CRC_TABLE[(c^byte)&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function u16(n){ const b=new Uint8Array(2); new DataView(b.buffer).setUint16(0,n&0xFFFF,true); return b; }
function u32(n){ const b=new Uint8Array(4); new DataView(b.buffer).setUint32(0,n>>>0,true); return b; }
export function zipStored(entries){
  const locals=[], centrals=[]; let offset=0;
  for(const [name,dataValue] of entries){
    const nameBuf=encoder.encode(name), data=dataValue instanceof Uint8Array?dataValue:encoder.encode(dataValue), crc=crc32(data);
    const local=joinBytes([u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nameBuf.length),u16(0),nameBuf,data]);
    locals.push(local);
    const central=joinBytes([u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nameBuf.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),nameBuf]);
    centrals.push(central); offset += local.length;
  }
  const centralStart=offset, centralBytes=joinBytes(centrals), localBytes=joinBytes(locals);
  const end=joinBytes([u32(0x06054b50),u16(0),u16(0),u16(entries.length),u16(entries.length),u32(centralBytes.length),u32(centralStart),u16(0)]);
  return joinBytes([localBytes,centralBytes,end]);
}
