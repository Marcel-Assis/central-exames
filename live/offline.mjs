// Encrypted outbox; key delivered only to an authorized staff session, held in memory.
// No password, token or clear CPF/patient data in IndexedDB. Browser storage can still be cleared.
const DB='central-exames-outbox-v1',STORE='jobs',FILES='pdfFiles';
const enc=new TextEncoder(),dec=new TextDecoder();
const openDb=()=>new Promise((ok,fail)=>{const r=indexedDB.open(DB,2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE)){const s=r.result.createObjectStore(STORE,{keyPath:'id'});s.createIndex('scope','scope')}if(!r.result.objectStoreNames.contains(FILES))r.result.createObjectStore(FILES,{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(Error('Armazenamento local indisponível'));r.onblocked=()=>fail(Error('Armazenamento local bloqueado'))});
async function tx(mode,op){const db=await openDb();try{return await new Promise((ok,fail)=>{const t=db.transaction(STORE,mode),r=op(t.objectStore(STORE));t.oncomplete=()=>ok(r.result);t.onabort=t.onerror=()=>fail(Error('Não foi possível gravar ou ler a fila local'))})}finally{db.close()}}

// One MiB encryption chunks; this is NOT a file-size limit.
// Blob handles are assembled without a single full-file ArrayBuffer or base64.
const CHUNK=1024*1024;
const aad=(id,index,size)=>enc.encode(id+':pdf:'+index+':'+size);
export async function encryptPdf(file,key,id){
 if(!(file instanceof Blob)||!Number.isSafeInteger(file.size)||file.size<=0)throw Error('PDF vazio ou inválido');
 const head=dec.decode(await file.slice(0,8).arrayBuffer());if(!/^%PDF-\d\.\d/.test(head))throw Error('PDF inválido');
 const chunks=[];
 for(let offset=0,index=0;offset<file.size;offset+=CHUNK,index++){
  const iv=crypto.getRandomValues(new Uint8Array(12)),plain=await file.slice(offset,offset+CHUNK).arrayBuffer();
  try{const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id,index,file.size)},key,plain);chunks.push(new Blob([iv,cipher]))}
  finally{new Uint8Array(plain).fill(0)}
 }
 return new Blob(chunks,{type:'application/octet-stream'});
}
export async function decryptPdf(blob,key,id,size){
 if(!(blob instanceof Blob)||!Number.isSafeInteger(size)||size<=0||blob.size!==size+28*Math.ceil(size/CHUNK))throw Error('PDF local incompleto');
 let pos=0;const parts=[];
 for(let offset=0,index=0;offset<size;offset+=CHUNK,index++){
  const n=Math.min(CHUNK,size-offset),iv=await blob.slice(pos,pos+12).arrayBuffer(),cipher=await blob.slice(pos+12,pos+28+n).arrayBuffer();
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(id,index,size)},key,cipher);
  parts.push(new Blob([plain]));new Uint8Array(plain).fill(0);pos+=n+28;
 }
 return new Blob(parts,{type:'application/pdf'});
}

export function validCpf(value){if(typeof value!=='string'||!/^[\d.\-\s]+$/.test(value))return false;const n=value.replace(/\D/g,'');if(n.length!==11||/^(\d)\1+$/.test(n))return false;for(let k=9;k<11;k++){let sum=0;for(let i=0;i<k;i++)sum+=Number(n[i])*(k+1-i);const x=(sum*10)%11;if(Number(n[k])!==(x===10?0:x))return false}return true}
export const temporary=e=>e?.name!=='AbortError'&&(e instanceof TypeError||e?.name==='TimeoutError'||[408,429,500,502,503,504,507].includes(e?.status));
export async function createOutbox({scope,key}){
 if(typeof scope!=='string'||!/^[-a-f0-9]{36}:[-a-f0-9]{36}$/.test(scope)||typeof key!=='string'||!navigator.locks||!crypto.subtle)throw Error('Fila local indisponível neste navegador');
 const raw=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));if(raw.length!==32)throw Error('Chave inválida');
 const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);raw.fill(0);
 const idFor=id=>scope+':'+id;
 const seal=async j=>{const iv=crypto.getRandomValues(new Uint8Array(12)),id=idFor(j.id);const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},secret,enc.encode(JSON.stringify(j)));return {id,scope,iv,data}};
 const put=async j=>{const sealed=await seal(j);await tx('readwrite',s=>s.put(sealed))};
 const list=async()=>{const rows=await tx('readonly',s=>s.index('scope').getAll(scope));const out=[];for(const r of rows){try{const j=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv,additionalData:enc.encode(r.id)},secret,r.data)));if(idFor(j.id)!==r.id)throw Error();out.push(j)}catch{throw Error('Não foi possível recuperar a fila. Não apague os dados do navegador.')}}return out.sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id))};
 const both=async fn=>{const db=await openDb();try{await new Promise((ok,fail)=>{const t=db.transaction([STORE,FILES],'readwrite');t.oncomplete=ok;t.onabort=t.onerror=()=>fail(Error('Não foi possível gravar o PDF local. Preserve o arquivo original.'));fn(t.objectStore(STORE),t.objectStore(FILES))})}finally{db.close()}};
 const putReport=async(j,file)=>{if(j.kind!=='report'||j.payload.bytes!==file.size)throw Error('Documento inválido');const sealed=await seal(j),id=idFor(j.id),blob=await encryptPdf(file,secret,id);await both((jobs,files)=>{jobs.add(sealed);files.add({id,blob})})};
 const readReport=async j=>{const db=await openDb();let r;try{r=await new Promise((ok,fail)=>{const req=db.transaction(FILES).objectStore(FILES).get(idFor(j.id));req.onsuccess=()=>ok(req.result);req.onerror=fail})}finally{db.close()}return decryptPdf(r?.blob,secret,idFor(j.id),j.payload.bytes)};
 const remove=id=>both((jobs,files)=>{jobs.delete(idFor(id));files.delete(idFor(id))});
 const lock=fn=>navigator.locks.request(DB+':'+scope,fn);
 const syncLock=fn=>navigator.locks.request(DB+':sync:'+scope,fn);
 return {list,put,putReport,readReport,remove,lock,syncLock};
}
// When a CPF has not been verified, no patient is matched by name.
// A failed response after a write is retried with the same immutable payload/key.
export async function syncJob(job,client,store,active=()=>true){
 if(!active())return 'waiting';
 let j=job;
 if(j.phase==='review')return 'review';
 if(j.kind==='report'){
  let blob;try{blob=await store.readReport(j)}catch{await store.put({...j,phase:'review',reason:'PDF local indisponível ou corrompido. Preserve o original e procure a administração.'});return 'review'}
  if(!active())return 'waiting';
  try{if(client.resumableEnabled)await client.uploadResumable(j.payload.examId,j.payload.version,blob,j.payload.reason||'',j.id);else await client.upload(j.payload.examId,j.payload.version,blob,j.payload.reason||'');await store.remove(j.id);return 'sent'}catch(e){if(temporary(e)||e?.status===401)return 'waiting';await store.put({...j,phase:'review',reason:e?.status===409?'Versão do exame mudou ou envio anterior foi confirmado. Confira o laudo vigente; não reenvie automaticamente.':'Envio recusado. Confira a publicação e preserve o PDF original.'});return 'review'}
 }
 if(j.phase==='lookup'){
  try{
   const r=await client.lookup(j.cpf);
   if(!active())return 'waiting';
   if(r.found){await store.put({...j,phase:'review',reviewKind:'patient',reason:'CPF existente: confirme o paciente cadastrado ou a inclusão de um novo.'});return 'review'}
   j={...j,phase:'send',payload:{...j.payload,expect_new_tutor:true}};await store.put(j);
  }catch(e){if(temporary(e)||e?.status===401)return 'waiting';await store.put({...j,phase:'review',reviewKind:'lookup',reason:'Consulta não autorizada ou cadastro inválido. Confira com a administração.'});return 'review'}
 }
 if(!active())return 'waiting';
 try{await client.register(j.cpf,j.payload,j.id);await store.remove(j.id);return 'sent'}
 catch(e){if(temporary(e)||e?.status===401)return 'waiting';await store.put({...j,phase:'review',reviewKind:'sent',reason:e?.status===409?'Conflito de cadastro ou exame. Confira antes de reenviar.':'O servidor recusou o lançamento. Confira os dados.'});return 'review'}
}
