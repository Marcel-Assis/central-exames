// Explicit synthetic-only Storage transport check, never clinical publication.
import {randomUUID,createHash} from 'node:crypto';
import {writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createPdfWorkspace} from '../server/private-spool.mjs';
import {createStorage} from '../server/storage.mjs';
import {samplePdf} from '../src/pdf.mjs';
const e=process.env,origin='https://yowtiubkjsrnihmyblgl.supabase.co',bucket='central-exames-laudos';
let dir,key,created=false;
try{
 if(e.EXAMES_HOMOLOGATION!=='true'||e.EXAMES_STORAGE_SMOKE_SYNTHETIC!=='true'||e.SUPABASE_URL!==origin||process.getuid?.()===0||!e.SUPABASE_PUBLISHABLE_KEY)throw Error('Ambiente inválido');
 const storage=createStorage({url:origin,serviceRoleJwt:e.SUPABASE_STORAGE_SERVICE_ROLE_JWT});
 dir=await createPdfWorkspace(e.EXAMES_PDF_TEMP_DIR);
 key=randomUUID()+'/'+randomUUID()+'/'+randomUUID()+'.pdf';
 const bytes=Buffer.from(await samplePdf('SMOKE-FICTICIO').blob.arrayBuffer()),source=join(dir,'synthetic.pdf');
 await writeFile(source,bytes,{flag:'wx',mode:0o600});
 const checksum=createHash('sha256').update(bytes).digest();
 await storage.put(key,source);created=true;
 if(await storage.verify(key,checksum,bytes.length)!==true)throw Error('Integridade inválida');
 const anon=await fetch(origin+'/storage/v1/object/authenticated/'+bucket+'/'+key,{headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 await anon.body?.cancel();if(![400,401,403,404].includes(anon.status))throw Error('Privacidade não confirmada');
 let duplicateRejected=false;try{await storage.put(key,source)}catch{duplicateRejected=true}
 if(!duplicateRejected||await storage.verify(key,checksum,bytes.length)!==true)throw Error('Criação exclusiva não confirmada');
 console.log('Storage smoke: upload sintético, SHA256, tamanho, acesso sem sessão bloqueado e tentativa duplicada recusada.');
}catch{console.error('Storage smoke não aprovado. Confira configuração, provedor e fixture.');process.exitCode=1}
finally{
 if(created){try{
  const jwt=e.SUPABASE_STORAGE_SERVICE_ROLE_JWT;
  const r=await fetch(origin+'/storage/v1/object/'+bucket,{method:'DELETE',headers:{apikey:jwt,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[key]}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  const data=await r.json();if(!r.ok||!Array.isArray(data)||!data.some(x=>x.name===key))throw Error('Limpeza não confirmada');
  console.log('Objeto sintético removido via API Storage.');
 }catch{console.error('Limpeza não confirmada; confira exclusivamente o objeto sintético: '+key);process.exitCode=1}}
 else if(key)console.error('Upload não confirmado; verifique se o objeto sintético existe antes de limpar: '+key);
 if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{process.exitCode=1});
}
