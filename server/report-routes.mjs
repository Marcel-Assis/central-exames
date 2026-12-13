// Fetch-style routes; deployment requires same-origin reverse proxy, scanner and secrets.
import {mkdtemp,rm,open} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {Readable} from 'node:stream';import {pipeline} from 'node:stream/promises';import {createWriteStream} from 'node:fs';
import {Transform} from 'node:stream';
import {createPdfWorkspace,checkSpace} from './private-spool.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const response=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status)=>Object.assign(Error('Operação indisponível'),{status});
export function createReportRoutes({verify,run,upload,storage,enabled=false,tempRoot=null}){
 return async req=>{
  let dir;
  try{
   if(!enabled)throw fail(503);
   if(req.method!=='POST')throw fail(405);
   const token=/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/.exec(req.headers.get('authorization')||'')?.[1];if(!token||token.length>8192)throw fail(401);
   const identity=await verify(token);if(!uuid(identity?.id)||!uuid(identity?.sessionId)||!['aal1','aal2'].includes(identity.aal))throw fail(401);
   const u=new URL(req.url),clinicId=req.headers.get('x-clinic-id'),examId=req.headers.get('x-exam-id');
   if(!uuid(clinicId)||!uuid(examId))throw fail(400);
   if(u.pathname==='/api/reports/upload'){
    if(identity.aal!=='aal2')throw fail(403);
    const version=Number(req.headers.get('x-exam-version')),confirmed=req.headers.get('x-confirmed')==='true';
    let reason;try{reason=decodeURIComponent(req.headers.get('x-reason')||'').trim()||null}catch{throw fail(400)}
    if(!Number.isSafeInteger(version)||version<1||!confirmed||reason?.length>240||req.headers.get('content-type')!=='application/pdf'||!req.body)throw fail(400);
    const pre=await run(identity,'reportPreflight',[clinicId,examId,version]);if(pre.replace&&!reason)throw fail(400);
    dir=tempRoot?await createPdfWorkspace(tempRoot):await mkdtemp(join(tmpdir(),'exames-upload-'));const source=join(dir,'input.pdf');
    const guard=new Transform({transform(chunk,encoding,callback){if(!tempRoot){callback(null,chunk);return}checkSpace(tempRoot,chunk.byteLength).then(()=>callback(null,chunk),callback)}});
    await pipeline(Readable.fromWeb(req.body),guard,createWriteStream(source,{flags:'wx',mode:0o600}),{signal:req.signal});
    const f=await open(source,'r');try{const head=Buffer.alloc(8);await f.read(head,0,8,0);if(!/^%PDF-\d\.\d/.test(head.toString('ascii')))throw fail(400)}finally{await f.close()}
    return response(200,{data:await upload({identity,clinicId,examId,version,source,confirmed,reason})});
   }
   if(u.pathname==='/api/reports/read'){
    const reportId=req.headers.get('x-report-id'),preview=req.headers.get('x-preview')==='true',action=req.headers.get('x-action')||'download';
    if(!uuid(reportId)||!['view','download','share'].includes(action)||preview&&identity.aal!=='aal2')throw fail(400);
    const r=await run(identity,'reportRead',[clinicId,examId,reportId,preview,action]);
    if(r.object_key!==clinicId+'/'+examId+'/'+reportId+'.pdf')throw fail(503);
    const remote=await storage.read(r.object_key);
    return new Response(remote.body,{status:200,headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Laudo-'+examId+'.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
   }
   if(u.pathname==='/api/reports/withdraw'){
    if(identity.aal!=='aal2')throw fail(403);
    const version=Number(req.headers.get('x-exam-version'));let reason;try{reason=decodeURIComponent(req.headers.get('x-reason')||'').trim()}catch{throw fail(400)}
    if(!Number.isSafeInteger(version)||version<1||!reason||reason.length>240)throw fail(400);
    return response(200,{data:await run(identity,'reportWithdraw',[clinicId,examId,version,reason])});
   }
   throw fail(404);
  }catch(e){const status=[400,401,403,404,405,409,413,503,507].includes(e?.status)?e.status:({42501:403,22023:400,'40001':409,'23505':409,'22P02':400})[e?.code]||500;return response(status,{error:'Não foi possível concluir a operação.'})}
  finally{if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{})}
 };
}
