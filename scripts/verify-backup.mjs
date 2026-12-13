// Offline verification of copies in a trusted, encrypted, private backup directory.
// Does not fetch, restore, delete or publish anything.
import {lstat,readFile,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {checkPrivateRoot} from '../server/private-spool.mjs';
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const pattern=new RegExp('^'+uuid+'/'+uuid+'/'+uuid+'\\.pdf$');
async function checkedPath(root,parts){
 let p=root;
 for(let i=0;i<parts.length;i++){
  p=join(p,parts[i]);const s=await lstat(p);
  if(s.isSymbolicLink()||(s.mode&0o077)!==0||(process.getuid&&s.uid!==process.getuid())||(i===parts.length-1?!s.isFile():!s.isDirectory()))throw Error('Cópia não protegida');
 }
 return p;
}
export async function verifyBackup(root){
 if(typeof root!=='string'||!isAbsolute(root))throw Error('Diretório absoluto obrigatório');
 await checkPrivateRoot(root);
 const path=await checkedPath(root,['manifest.json']);
 const manifest=JSON.parse(await readFile(path,'utf8'));
 if(manifest?.format!==1||!Array.isArray(manifest.reports))throw Error('Manifesto inválido');
 const seen=new Set();let verified=0,failed=0;
 for(const entry of manifest.reports){
  if(!entry||typeof entry.key!=='string'||!pattern.test(entry.key)||seen.has(entry.key)||typeof entry.sha256!=='string'||! /^[0-9a-f]{64}$/.test(entry.sha256)||typeof entry.bytes!=='string'||! /^[1-9][0-9]*$/.test(entry.bytes))throw Error('Manifesto inválido');
  seen.add(entry.key);
  let fd;
  try{
   const p=await checkedPath(root,['objects',...entry.key.split('/')]);
   fd=await open(p,constants.O_RDONLY|constants.O_NOFOLLOW);
   const info=await fd.stat({bigint:true}),expected=BigInt(entry.bytes);
   if(!info.isFile()||info.size!==expected)throw Error('Tamanho divergente');
   const h=createHash('sha256');let size=0n;
   for await(const c of fd.createReadStream({autoClose:false})){size+=BigInt(c.length);h.update(c)}
   if(size!==expected||h.digest('hex')!==entry.sha256)throw Error('Integridade divergente');
   verified++;
  }catch{failed++}finally{if(fd)await fd.close()}
 }
 return {expected:manifest.reports.length,verified,failed};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==3||process.getuid?.()===0)throw Error('Ambiente inválido');
  const result=await verifyBackup(process.argv[2]);console.log(JSON.stringify(result));
  if(result.failed||!result.expected)process.exitCode=1;
 }catch{console.error('Verificação não concluída. Confira volume protegido, manifesto e permissões.');process.exitCode=1}
}
