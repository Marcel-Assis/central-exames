// Fail closed: clean result only, no public sample-upload service.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {lstat} from 'node:fs/promises';
import {resolve} from 'node:path';
const exec=promisify(execFile);
const opts={timeout:180000,maxBuffer:65536,killSignal:'SIGKILL',windowsHide:true,env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}};
export function createScanner({run=exec}={}){
 return async source=>{
  try{
   const path=resolve(source),info=await lstat(path);
   if(!info.isFile()||info.isSymbolicLink()||info.size<=0)return false;
   // ClamAV engine limits are security controls, not a per-PDF application cap.
   // Alert on exceeded scan limits, encrypted content and stale signatures.
   const r=await run('clamscan',['--no-summary','--official-db-only=yes','--fail-if-cvd-older-than=3','--alert-exceeds-max=yes','--alert-encrypted=yes','--follow-file-symlinks=0','--scan-pdf=yes','--',path],opts);
   return typeof r.stdout==='string'&&r.stdout.trim()===path+': OK'&&!r.stderr?.trim();
  }catch{return false}
 };
}
export async function checkScanner({run=exec}={}){
 try{const r=await run('clamscan',['--version'],{...opts,timeout:5000});if(!/^ClamAV\s+\d/.test(r.stdout||''))throw Error();}catch{throw Error('Scanner indisponível')}
}
