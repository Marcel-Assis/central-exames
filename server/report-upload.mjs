// Trusted server orchestration. Not an exposed endpoint. Only server-owned temp paths.
import {withOptimizedPdf,fileDigest} from './pdf-optimizer.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createReportUploader({run,storage,scan,optimize=false,optimizer=withOptimizedPdf}){
 if(typeof run!=='function'||typeof storage?.put!=='function'||typeof storage?.verify!=='function'||typeof scan!=='function')throw Error('Serviço de laudos incompleto');
 return async ({identity,clinicId,examId,version,source,confirmed,reason=null,beforeFinalize=null})=>{
  if(!uuid(identity?.id)||!uuid(identity?.sessionId)||identity.aal!=='aal2'||!uuid(clinicId)||!uuid(examId)||!Number.isSafeInteger(version)||version<1||confirmed!==true||typeof source!=='string'||(reason!==null&&(typeof reason!=='string'||reason.length>240)))throw Error('Operação inválida');
  // Mandatory independent scanner; optimization itself is NOT a security scan.
  if(await scan(source)!==true)throw Error('Documento não aprovado');
  return optimizer(source,async selected=>{
   if(selected.optimized&&await scan(selected.path)!==true)throw Error('Documento otimizado não aprovado');
   if(!(await fileDigest(selected.path)).equals(selected.checksum))throw Error('Documento alterado');
   const staged=await run(identity,'reportStage',[clinicId,examId,version,selected.checksum,selected.bytes]);
   if(!uuid(staged?.id)||staged.object_key!==clinicId+'/'+examId+'/'+staged.id+'.pdf')throw Error('Destino inválido');
   // Adapter must use create-only storage, verify remotely against the exact
   // byte count and SHA256; no overwrite, public link or client-supplied hash.
   await storage.put(staged.object_key,selected.path,{contentType:'application/pdf',upsert:false});
   if(await storage.verify(staged.object_key,selected.checksum,selected.bytes)!==true)throw Error('Arquivo não confirmado');
   // Durable resumable checkpoint must precede any publication attempt.
   if(beforeFinalize)await beforeFinalize(staged.id);
   const result=await run(identity,'reportFinalize',[clinicId,examId,version,staged.id,selected.checksum,selected.bytes,reason]);
   return {result,optimization:{applied:selected.optimized,originalBytes:selected.originalBytes,storedBytes:selected.bytes}};
  },{enabled:optimize});
 };
}
