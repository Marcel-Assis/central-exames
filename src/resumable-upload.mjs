// Same-origin resumable protocol. Immutable operation ID lives in the encrypted local queue.
const CHUNK=2*1024*1024;
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes));
export async function resumableUpload({send,headers,id,file,signal}){
 if(!(file instanceof Blob)||file.size<8||typeof id!=='string')throw Error('PDF inválido');
 const hashes=[];for(let i=0;i<file.size;i+=CHUNK){signal?.throwIfAborted();hashes.push(await digest(await file.slice(i,i+CHUNK).arrayBuffer()))}
 const manifest=await digest(new TextEncoder().encode(hashes.join('')));
 const common={...headers,'X-Upload-Id':id,'X-Upload-Size':String(file.size),'X-Upload-Manifest':manifest};
 const request=async(action,extra={},body)=>{const r=await send('/api/reports/resumable/'+action,{...common,...extra},body,signal?AbortSignal.any([signal,AbortSignal.timeout(action==='finish'?300000:30000)]):AbortSignal.timeout(action==='finish'?300000:30000));const d=(await r.json()).data;if(!d||!Number.isSafeInteger(d.offset)||d.offset<0||d.offset>file.size||d.offset!==file.size&&d.offset%CHUNK!==0||typeof d.complete!=='boolean'||d.complete&&d.offset!==file.size)throw Error('Confirmação de envio inválida');return d};
 let state=await request('status');if(state.complete)return state;
 while(state.offset<file.size){signal?.throwIfAborted();const at=state.offset,chunk=file.slice(at,at+CHUNK);state=await request('chunk',{'Content-Type':'application/octet-stream','X-Upload-Offset':String(at),'X-Chunk-Sha256':hashes[at/CHUNK]},chunk);if(state.offset!==at+chunk.size)throw Error('Confirmação de bloco inválida')}
 state=await request('finish');if(!state.complete)throw Error('Publicação não confirmada');return state;
}
