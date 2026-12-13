// Private single-process resumable ingress. Not TUS; no external URLs or public objects.
import {mkdir,lstat,statfs,readdir,readFile,writeFile,rename,rm,open,utimes} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const CHUNK=2*1024*1024,TTL=24*60*60*1000;
// Completed receipts are retained independently of active transfer slots.
const MAX_ACTIVE=32,MAX_RECEIPTS=2048;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const fail=status=>Object.assign(Error('Operação indisponível'),{status});
const sha=b=>createHash('sha256').update(b).digest('hex');
const response=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function atomic(path,data){const tmp=path+'.tmp';await writeFile(tmp,data,{mode:0o600,flag:'w',flush:true});await rename(tmp,path)}
async function optional(path){try{return await readFile(path)}catch(e){if(e.code==='ENOENT')return null;throw e}}
function seal(key,aad,plain){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(aad));return Buffer.concat([iv,c.update(plain),c.final(),c.getAuthTag()])}
function unseal(key,aad,blob){const d=createDecipheriv('aes-256-gcm',key,blob.subarray(0,12));d.setAAD(Buffer.from(aad));d.setAuthTag(blob.subarray(-16));return Buffer.concat([d.update(blob.subarray(12,-16)),d.final()])}
async function body(req,max){let n=0;const parts=[];if(!req.body)throw fail(400);for await(const b of req.body){n+=b.byteLength;if(n>max)throw fail(413);parts.push(b)}return Buffer.concat(parts)}
export function createResumableRoutes({verify,run,upload,root,key,enabled=false,now=Date.now}){
 if(enabled&&(!isAbsolute(root||'')||!Buffer.isBuffer(key)||key.length!==32))throw Error('Diretório privado e chave de upload necessários');
 const busy=new Set();let sweepTime=-Infinity,admission=Promise.resolve();
 // Serialize only directory admission, not chunk processing or remote uploads.
 const admit=async fn=>{const previous=admission;let release;admission=new Promise(resolve=>{release=resolve});await previous;try{return await fn()}finally{release()}};
 const exists=async path=>{try{await lstat(path);return true}catch(e){if(e.code==='ENOENT')return false;throw e}};
 const clearParts=async dir=>{for(const name of await readdir(dir))if(/^part-\d+(?:\.tmp)?$/.test(name))await rm(join(dir,name),{force:true})};
 const rootCheck=async()=>{const s=await lstat(root);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||(process.getuid&&s.uid!==process.getuid()))throw fail(503)};
 const reserve=async n=>{const s=await statfs(root);if(s.bavail*s.bsize<n+64*1024*1024)throw fail(507)};
 const sweep=async()=>{if(now()-sweepTime<60000)return;sweepTime=now();for(const e of await readdir(root,{withFileTypes:true})){if(!e.isDirectory()||!/^[-a-f0-9]{36}$/.test(e.name)||busy.has(e.name))continue;const path=join(root,e.name),s=await lstat(path);if(now()-s.mtimeMs>TTL&&!busy.has(e.name)){busy.add(e.name);try{await rm(path,{recursive:true,force:true})}finally{busy.delete(e.name)}}}};
 const handle=async req=>{
  let id,locked=false,assembled;
  try{
   if(!enabled)throw fail(503);if(req.method!=='POST')throw fail(405);
   const token=/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/.exec(req.headers.get('authorization')||'')?.[1];
   if(!token||token.length>8192)throw fail(401);
   const identity=await verify(token);if(!uuid(identity?.id)||!uuid(identity?.sessionId))throw fail(401);if(identity.aal!=='aal2')throw fail(403);
   const h=req.headers,clinicId=h.get('x-clinic-id'),examId=h.get('x-exam-id');id=h.get('x-upload-id');
   const version=Number(h.get('x-exam-version')),size=Number(h.get('x-upload-size')),manifest=h.get('x-upload-manifest');
   let reason;try{reason=decodeURIComponent(h.get('x-reason')||'').trim()||null}catch{throw fail(400)}
   if(!uuid(clinicId)||!uuid(examId)||!uuid(id)||!Number.isSafeInteger(version)||version<1||!Number.isSafeInteger(size)||size<8||!hex(manifest)||h.get('x-confirmed')!=='true'||reason?.length>240)throw fail(400);
   const action=new URL(req.url).pathname.split('/').at(-1);if(!['status','chunk','finish'].includes(action))throw fail(404);
   await rootCheck();if(busy.has(id))throw fail(429);busy.add(id);locked=true;await sweep();
   const dir=join(root,id),metaPath=join(dir,'meta.enc'),receiptPath=join(dir,'done.enc'),checkpointPath=join(dir,'finalizing.enc');
   const meta={actor:identity.id,clinicId,examId,version,size,manifest,reason};
   const metaText=JSON.stringify(meta);
   let raw=await optional(metaPath);
   if(raw){
    let stored;try{stored=unseal(key,id+':meta',raw).toString()}catch{throw fail(409)}
    if(stored!==metaText)throw fail(409);
    // Clear any assembled file left by an interrupted process before returning status.
    await rm(join(dir,'assembled.pdf'),{force:true});
    const done=await optional(receiptPath);
    if(done){
     try{if(unseal(key,id+':done',done).toString()!=='confirmed')throw Error()}catch{throw fail(409)}
     const ctx=await run(identity,'context',[clinicId]);if(!ctx?.staff?.permissions?.some(p=>['publish','correct'].includes(p)))throw fail(403);
     // A crash after writing the receipt must not retain redundant encrypted chunks.
     await clearParts(dir).catch(()=>{});
     return response(200,{data:{complete:true,offset:size}});
    }
    const checkpoint=await optional(checkpointPath);
    if(checkpoint){
     let reportId;try{reportId=unseal(key,id+':finalizing',checkpoint).toString();if(!uuid(reportId))throw Error()}catch{throw fail(409)}
     // Only the exact server-recorded report can prove a prior publication. Never restage on ambiguity.
     const result=await run(identity,'reportReconcile',[clinicId,examId,reportId]);
     if(result?.confirmed!==true)throw fail(409);
     await atomic(receiptPath,seal(key,id+':done',Buffer.from('confirmed')));
     await utimes(dir,new Date(),new Date());await clearParts(dir).catch(()=>{});
     return response(200,{data:{complete:true,offset:size}});
    }
   }
   const pre=await run(identity,'reportPreflight',[clinicId,examId,version]);if(pre.replace&&!reason)throw fail(400);
   if(!raw){
    if(action!=='status')throw fail(409);
    // Global temporary-session bound; no arbitrary per-file size limit.
    await admit(async()=>{
     const entries=(await readdir(root,{withFileTypes:true})).filter(x=>x.isDirectory()&&uuid(x.name));let active=0,receipts=0;
     for(const entry of entries){if(await exists(join(root,entry.name,'done.enc')))receipts++;else active++;}
     // Reserve a future receipt for every admitted transfer, even if all finish concurrently.
     if(active>=MAX_ACTIVE||active+receipts>=MAX_RECEIPTS)throw fail(429);
     await mkdir(dir,{mode:0o700,recursive:true});await atomic(metaPath,seal(key,id+':meta',Buffer.from(metaText)));
    });
   }
   await utimes(dir,new Date(),new Date());
   const names=new Set(await readdir(dir));let offset=0,index=0;
   while(names.has('part-'+index)&&offset<size){offset+=Math.min(CHUNK,size-offset);index++}
   if([...names].filter(n=>/^part-\d+$/.test(n)).length!==index)throw fail(409);
   if(action==='status')return response(200,{data:{complete:false,offset}});
   if(action==='chunk'){
    const at=Number(h.get('x-upload-offset')),digest=h.get('x-chunk-sha256');
    if(!Number.isSafeInteger(at)||at!==offset||at>=size||!hex(digest)||h.get('content-type')!=='application/octet-stream')throw fail(409);
    const length=Math.min(CHUNK,size-offset);await reserve(length+28);
    const bytes=await body(req,length);if(bytes.length!==length||sha(bytes)!==digest)throw fail(400);
    await atomic(join(dir,'part-'+index),seal(key,id+':'+index+':'+manifest,bytes));bytes.fill(0);
    return response(200,{data:{complete:false,offset:offset+length}});
   }
   if(offset!==size)throw fail(409);
   await reserve(size);assembled=join(dir,'assembled.pdf');const f=await open(assembled,'w',0o600);const manifestHash=createHash('sha256');
   try{for(let i=0;i<index;i++){const bytes=unseal(key,id+':'+i+':'+manifest,await readFile(join(dir,'part-'+i)));try{if(bytes.length!==Math.min(CHUNK,size-i*CHUNK)||i===0&&!/^%PDF-\d\.\d/.test(bytes.subarray(0,8).toString('ascii')))throw fail(400);manifestHash.update(sha(bytes));let pos=0;while(pos<bytes.length){const {bytesWritten}=await f.write(bytes,pos,bytes.length-pos,null);if(!bytesWritten)throw fail(503);pos+=bytesWritten}}finally{bytes.fill(0)}}await f.sync()}finally{await f.close()}
   if(manifestHash.digest('hex')!==manifest)throw fail(400);
   // Mandatory scanner, storage hash verification, and transactional version checks live here.
   await upload({identity,clinicId,examId,version,source:assembled,confirmed:true,reason,beforeFinalize:async reportId=>{if(!uuid(reportId))throw fail(503);await atomic(checkpointPath,seal(key,id+':finalizing',Buffer.from(reportId)))}});
   await atomic(receiptPath,seal(key,id+':done',Buffer.from('confirmed')));
   await utimes(dir,new Date(),new Date());
   await clearParts(dir).catch(()=>{});
   return response(200,{data:{complete:true,offset:size}});
  }catch(e){const status=[400,401,403,404,405,409,413,429,503,507].includes(e?.status)?e.status:({42501:403,22023:400,'40001':409,'23505':409,'22P02':400,ENOSPC:507})[e?.code]||500;return response(status,{error:'Não foi possível concluir o envio.'})}
  finally{if(assembled)await rm(assembled,{force:true}).catch(()=>{});if(locked)busy.delete(id)}
 };
 // Called only from the trusted single-process runtime, never a browser route.
 handle.cleanup=async()=>{if(!enabled)return;await rootCheck();await sweep()};
 return handle;
}
