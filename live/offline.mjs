// Encrypted outbox; key delivered only to an authorized staff session, held in memory.
// No password, token or clear CPF/patient data in IndexedDB. Browser storage can still be cleared.
const DB='central-exames-outbox-v1',STORE='jobs';
const enc=new TextEncoder(),dec=new TextDecoder();
const openDb=()=>new Promise((ok,fail)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore(STORE,{keyPath:'id'});s.createIndex('scope','scope')};r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(Error('Armazenamento local indisponível'));r.onblocked=()=>fail(Error('Armazenamento local bloqueado'))});
async function tx(mode,op){const db=await openDb();try{return await new Promise((ok,fail)=>{const t=db.transaction(STORE,mode),r=op(t.objectStore(STORE));t.oncomplete=()=>ok(r.result);t.onabort=t.onerror=()=>fail(Error('Não foi possível gravar ou ler a fila local'))})}finally{db.close()}}
export function validCpf(value){if(typeof value!=='string'||!/^[\d.\-\s]+$/.test(value))return false;const n=value.replace(/\D/g,'');if(n.length!==11||/^(\d)\1+$/.test(n))return false;for(let k=9;k<11;k++){let sum=0;for(let i=0;i<k;i++)sum+=Number(n[i])*(k+1-i);const x=(sum*10)%11;if(Number(n[k])!==(x===10?0:x))return false}return true}
export const temporary=e=>e?.name!=='AbortError'&&(e instanceof TypeError||[408,429,500,502,503,504].includes(e?.status));
export async function createOutbox({scope,key}){
 if(typeof scope!=='string'||!/^[-a-f0-9]{36}:[-a-f0-9]{36}$/.test(scope)||typeof key!=='string'||!navigator.locks||!crypto.subtle)throw Error('Fila local indisponível neste navegador');
 const raw=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));if(raw.length!==32)throw Error('Chave inválida');
 const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);raw.fill(0);
 const idFor=id=>scope+':'+id;
 const seal=async j=>{const iv=crypto.getRandomValues(new Uint8Array(12)),id=idFor(j.id);const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},secret,enc.encode(JSON.stringify(j)));return {id,scope,iv,data}};
 const put=async j=>{const sealed=await seal(j);await tx('readwrite',s=>s.put(sealed))};
 const list=async()=>{const rows=await tx('readonly',s=>s.index('scope').getAll(scope));const out=[];for(const r of rows){try{const j=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv,additionalData:enc.encode(r.id)},secret,r.data)));if(idFor(j.id)!==r.id)throw Error();out.push(j)}catch{throw Error('Não foi possível recuperar a fila. Não apague os dados do navegador.')}}return out.sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id))};
 const remove=id=>tx('readwrite',s=>s.delete(idFor(id)));
 const lock=fn=>navigator.locks.request(DB+':'+scope,fn);
 return {list,put,remove,lock};
}
// When a CPF has not been verified, no patient is matched by name.
// A failed response after a write is retried with the same immutable payload/key.
export async function syncJob(job,client,store){
 let j=job;
 if(j.phase==='review')return 'review';
 if(j.phase==='lookup'){
  try{
   const r=await client.lookup(j.cpf);
   if(r.found){await store.put({...j,phase:'review',reason:'CPF existente: confirme o paciente cadastrado ou a inclusão de um novo.'});return 'review'}
   j={...j,phase:'send',payload:{...j.payload,expect_new_tutor:true}};await store.put(j);
  }catch(e){if(temporary(e)||e?.status===401)return 'waiting';await store.put({...j,phase:'review',reason:'Consulta não autorizada ou cadastro inválido. Confira com a administração.'});return 'review'}
 }
 try{await client.register(j.cpf,j.payload,j.id);await store.remove(j.id);return 'sent'}
 catch(e){if(temporary(e)||e?.status===401)return 'waiting';await store.put({...j,phase:'review',reason:e?.status===409?'Conflito de cadastro ou exame. Confira antes de reenviar.':'O servidor recusou o lançamento. Confira os dados.'});return 'review'}
}
