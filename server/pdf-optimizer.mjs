// Server-side only. Input path must be an immutable, server-owned temporary file.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const exec=promisify(execFile);
export async function qpdf(args){
 const r=await exec('qpdf',args,{timeout:20000,maxBuffer:8*1024*1024,killSignal:'SIGKILL',windowsHide:true,env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}});
 return r.stdout;
}
export async function fileDigest(path){
 const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);return hash.digest();
}
// In addition to signatures, preserve forms, certification, archival profiles,
// attachments, actions, encryption and incremental revisions conservatively.
const protectedNames=new Set(['/Sig','/ByteRange','/DocTimeStamp','/AcroForm','/XFA','/Perms','/DSS','/VRI','/Encrypt','/Prev','/OutputIntents','/EmbeddedFiles','/AF','/JavaScript','/JS','/OpenAction','/AA','/Collection']);
export function sensitiveStructure(json){
 if(!json||json.version!==2||json.encrypt?.encrypted!==false||!Array.isArray(json.qpdf)||json.qpdf[0]?.jsonversion!==2||!json.qpdf[1]?.trailer?.value)return true;
 const pending=[json.qpdf[1]];
 while(pending.length){const v=pending.pop();if(typeof v==='string'){if(protectedNames.has(v)||v.startsWith('n:/'))return true;continue}
 if(v&&typeof v==='object')for(const [k,value] of Object.entries(v)){if(protectedNames.has(k)||k.startsWith('n:/'))return true;pending.push(value)}}
 return false;
}
const inspect=async(run,path)=>JSON.parse(await run(['--json=2','--json-key=encrypt','--json-key=qpdf','--json-stream-data=none',path]));
const normalization=['--qdf','--object-streams=disable','--stream-data=uncompress','--decode-level=generalized','--normalize-content=n','--no-original-object-ids','--preserve-unreferenced','--static-id'];
const same=(a,b)=>a.equals(b);
// Hash of QDF with deterministic ID only for comparison, never distributed.
// Strict equality intentionally yields false negatives; no relaxation on mismatch.
export async function withOptimizedPdf(source,consume,{enabled=false,run=qpdf}={}){
 const input=resolve(source),info=await stat(input);if(!info.isFile()||info.size<=0)throw Error('PDF vazio ou inválido');
 const original={path:input,bytes:info.size,checksum:await fileDigest(input)};
 const fallback=reason=>consume({...original,originalBytes:original.bytes,originalChecksum:original.checksum,optimized:false,reason});
 if(!enabled)return fallback('disabled');
 const dir=await mkdtemp(join(tmpdir(),'exames-pdf-'));
 let result;
 try{
  try{
   await run(['--check',input]);
   const before=await inspect(run,input);
   if(sensitiveStructure(before))result={reason:'protected-or-uncertain'};
   else{
    const candidate=join(dir,'candidate.pdf');
    await run(['--stream-data=compress','--decode-level=generalized','--recompress-flate','--compression-level=9','--object-streams=preserve','--preserve-unreferenced',input,candidate]);
    const size=(await stat(candidate)).size;
    if(size<=0||size>=original.bytes)result={reason:'no-gain'};
    else{
     await run(['--check',candidate]);
     const after=await inspect(run,candidate);
     const firstId=before.qpdf[1].trailer.value['/ID']?.[0];
     if(sensitiveStructure(after)||(firstId!==undefined&&firstId!==after.qpdf[1].trailer.value['/ID']?.[0]))result={reason:'protected-or-uncertain'};
     else{
      const left=join(dir,'before.qdf'),right=join(dir,'after.qdf');
      await run([...normalization,input,left]);await run([...normalization,candidate,right]);
      if(!same(await fileDigest(left),await fileDigest(right)))result={reason:'verification-mismatch'};
      else result={path:candidate,bytes:size,checksum:await fileDigest(candidate),originalBytes:original.bytes,originalChecksum:original.checksum,optimized:true,reason:'verified-smaller'};
     }
    }
   }
  }catch{result={reason:'optimization-unavailable'}}
  // Consumer failures must propagate; never retry a publication with the original.
  return result.optimized?await consume(result):await fallback(result.reason);
 }finally{await rm(dir,{recursive:true,force:true})}
}
