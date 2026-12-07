/* Bounded JavaScript environment port of jplephem2.24 DAF/SPK Type2
 * evaluation (spk.py/daf.py), not a new ephemeris or HD method algorithm.
 * Copyright 2012-2018 Brandon Rhodes (brandon@rhodesmill.org)
 * Permission is hereby granted, free of charge, to any person obtaining a
 * copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense,
 * and/or sell copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL
 * THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 * FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
 * DEALINGS IN THE SOFTWARE.
 */
export const DE440_READER_VERSION='JPL-DE440S-TYPE2-ARRAYBUFFER-R1';
export const DE440_KERNEL_SHA256='c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2';
const fail=code=>{throw Object.assign(Error(code),{code});};
// No file/network/UTC conversion or public kernel loader. Caller supplies the
// already-authorized private kernel. Returned vectors are geometric J2000,
// NOT apparent true-ecliptic longitudes or TRUE_NODE.V1 results.
export async function createDe440SpkReader(arrayBuffer){
 if(!(arrayBuffer instanceof ArrayBuffer)||arrayBuffer.byteLength<1024||arrayBuffer.byteLength>64*1024*1024||arrayBuffer.byteLength%8)fail('DE440_BUFFER_BOUNDARY');
 const buf=arrayBuffer.slice(0),bytes=new Uint8Array(buf),v=new DataView(buf),text=(s,n)=>new TextDecoder('ascii').decode(bytes.subarray(s,s+n));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==DE440_KERNEL_SHA256)fail('DE440_KERNEL_VERSION_REJECTED');
 if(text(0,8)!=='DAF/SPK '||text(88,8)!=='LTL-IEEE')fail('DE440_FORMAT_UNSUPPORTED');
 const I=o=>v.getInt32(o,true),D=o=>v.getFloat64(o,true),word=i=>{if(!Number.isSafeInteger(i)||i<1||i*8>buf.byteLength)fail('DE440_ADDRESS_INVALID');return D((i-1)*8);};
 if(I(8)!==2||I(12)!==6)fail('DE440_SUMMARY_FORMAT_UNSUPPORTED');
 let record=I(76);const visited=new Set(),segments=[];
 while(record){if(!Number.isSafeInteger(record)||record<1||record*1024>buf.byteLength||visited.has(record)||visited.size>=1024)fail('DE440_SUMMARY_CHAIN_INVALID');visited.add(record);const base=(record-1)*1024,next=D(base),count=D(base+16);if(!Number.isSafeInteger(count)||count<0||count>25)fail('DE440_SUMMARY_COUNT_INVALID');
  for(let n=0;n<count;n++){const p=base+24+n*40,s={startSeconds:D(p),endSeconds:D(p+8),target:I(p+16),center:I(p+20),frame:I(p+24),type:I(p+28),startWord:I(p+32),endWord:I(p+36)};if(s.frame!==1||s.type!==2)fail('DE440_SEGMENT_CAPABILITY_UNSUPPORTED');if(s.startWord<1||s.endWord<s.startWord+4||s.endWord*8>buf.byteLength)fail('DE440_SEGMENT_ADDRESS_INVALID');const init=word(s.endWord-3),interval=word(s.endWord-2),size=word(s.endWord-1),records=word(s.endWord);if(!Number.isFinite(init)||!(interval>0)||!Number.isSafeInteger(size)||size<5||(size-2)%3||!Number.isSafeInteger(records)||records<1||s.startWord+size*records+3!==s.endWord)fail('DE440_COEFFICIENT_LAYOUT_INVALID');segments.push(Object.freeze({...s,init,interval,size,records,coefficientCount:(size-2)/3}));}
  record=next;
 }
 if(!segments.length)fail('DE440_SEGMENTS_MISSING');
 function stateAt({center,target,tdbSecondsJ2000,tdbJulianDateParts,frame=1}){
  const split=Array.isArray(tdbJulianDateParts)&&tdbJulianDateParts.length===2&&tdbJulianDateParts.every(Number.isFinite);
  if(split){if(tdbSecondsJ2000!==undefined)fail('DE440_AMBIGUOUS_TIME_REPRESENTATION');tdbSecondsJ2000=(tdbJulianDateParts[0]-2451545)*86400+tdbJulianDateParts[1]*86400;}
  if(!Number.isSafeInteger(center)||!Number.isSafeInteger(target)||!Number.isFinite(tdbSecondsJ2000)||frame!==1)fail('DE440_EXPLICIT_TDB_FRAME_REQUIRED');
  const s=[...segments].reverse().find(s=>s.center===center&&s.target===target&&tdbSecondsJ2000>=s.startSeconds&&tdbSecondsJ2000<=s.endSeconds);if(!s)fail('DE440_SEGMENT_OR_TIME_UNAVAILABLE');
  const first=split?(tdbJulianDateParts[0]-2451545)*86400-s.init:tdbSecondsJ2000-s.init,second=split?tdbJulianDateParts[1]*86400:0;
  const i1=Math.floor(first/s.interval),i2=Math.floor(second/s.interval),combined=(first-i1*s.interval)+(second-i2*s.interval),i3=Math.floor(combined/s.interval);
  let index=i1+i2+i3,offset=combined-i3*s.interval;if(index===s.records){index--;offset+=s.interval;}if(index<0||index>=s.records)fail('DE440_TIME_OUT_OF_RANGE');
  const x=2*offset/s.interval-1,k=s.startWord+index*s.size+2,n=s.coefficientCount,position=[],velocity=[];
  for(let component=0;component<3;component++){let w0=0,w1=0,d0=0,d1=0;const coeff=j=>word(k+component*n+j);for(let j=n-1;j>=1;j--){const old0=w0,old1=w1;w0=coeff(j)+2*x*old0-old1;w1=old0;const oldD=d0;d0=2*old0+2*x*d0-d1;d1=oldD;}position.push(coeff(0)+x*w0-w1);velocity.push((w0+x*d0-d1)*2/s.interval);}
  if([...position,...velocity].some(x=>!Number.isFinite(x)))fail('DE440_NONFINITE_VECTOR');
  return Object.freeze({center,target,tdbSecondsJ2000,frame:'J2000_ICRF',positionKm:Object.freeze(position),velocityKmPerSecond:Object.freeze(velocity),kernelSHA256:digest,readerVersion:DE440_READER_VERSION,apparentCorrectionsApplied:false,utcConversionApplied:false});
 }
 return Object.freeze({version:DE440_READER_VERSION,kernelSHA256:digest,segments:Object.freeze(segments),stateAt,scope:'GEOMETRIC_SEGMENT_STATE_ONLY_NOT_HDR_BACKEND',providerUsed:false});
}
