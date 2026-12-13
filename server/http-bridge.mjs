// Loopback-only Node HTTP bridge. Reverse proxy/TLS required for any remote use.
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
const json=(res,status,message)=>{if(res.headersSent){res.destroy();return}res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Connection':'close'});res.end(JSON.stringify({error:message}))};
export function createHttpBridge(handler,{origin='http://127.0.0.1:8787',maxConcurrent=12,maxUploads=2,maxSync=8,requestsPerMinute=240,staticHandler,authHandler,ownerLoginHandler,enforceHost=false,now=()=>Date.now()}={}){
 if(typeof handler!=='function'||!Number.isInteger(maxConcurrent)||maxConcurrent<1||!Number.isInteger(maxUploads)||maxUploads<1||!Number.isInteger(maxSync)||maxSync<1||!Number.isInteger(requestsPerMinute)||requestsPerMinute<1)throw Error('Configuração inválida');
 const base=new URL(origin);if(base.pathname!=='/'||base.search||base.hash||base.username||base.password||!['http:','https:'].includes(base.protocol))throw Error('Origem inválida');
 if(enforceHost&&base.protocol!=='https:'&&!['127.0.0.1','localhost','[::1]'].includes(base.hostname))throw Error('Origem remota exige HTTPS');
 let active=0,uploads=0,syncs=0,times=[],authTimes=[];
 return createServer({requestTimeout:300000,headersTimeout:10000,maxHeaderSize:16384,keepAliveTimeout:5000},async(req,res)=>{
  // Explicit Host validation blocks DNS rebinding against the local runtime.
  // Reverse proxies must preserve the configured public Host, not trust forwarded headers.
  if(enforceHost&&req.headers.host?.toLowerCase()!==base.host.toLowerCase()){json(res,403,'Host não permitido');return}
  const path=req.url||'';
  if(path==='/healthz'&&req.method==='GET'){res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'application/json'});res.end('{"status":"ok"}');return}
  if(req.method==='GET'&&staticHandler){try{const r=await staticHandler(path);res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body)await pipeline(Readable.fromWeb(r.body),res);else res.end()}catch{json(res,500,'Rota indisponível')}return}
  if(!['/api/auth','/api/owner/login','/api/exams','/api/sync/wait','/api/reports/upload','/api/reports/read','/api/reports/withdraw','/api/reports/resumable/status','/api/reports/resumable/chunk','/api/reports/resumable/finish'].includes(path)){json(res,404,'Rota indisponível');return}
  if(req.method!=='POST'){json(res,405,'Método não permitido');return}
  if(req.headers.origin&&req.headers.origin!==base.origin){json(res,403,'Origem não permitida');return}
  const isUpload=path==='/api/reports/upload'||path.startsWith('/api/reports/resumable/'),isOwner=path==='/api/owner/login',isAuth=path==='/api/auth'||isOwner,isSync=path==='/api/sync/wait',time=now();times=times.filter(t=>time-t<60000);authTimes=authTimes.filter(t=>time-t<60000);
  const selectedAuth=isOwner?ownerLoginHandler:authHandler;
  if(isAuth&&(!selectedAuth||authTimes.length>=20)){json(res,selectedAuth?429:404,'Autenticação indisponível');return}
  if(times.length>=requestsPerMinute||(isSync?syncs>=maxSync:active>=maxConcurrent)||isUpload&&uploads>=maxUploads){res.setHeader('Retry-After','10');json(res,429,'Serviço ocupado; tente novamente');return}
  // Count only admitted Auth requests, not requests rejected by global capacity.
  if(isAuth)authTimes.push(time);
  times.push(time);if(isSync)syncs++;else active++;if(isUpload)uploads++;
  const controller=new AbortController(),abort=()=>controller.abort();res.on('close',abort);req.on('aborted',abort);
  try{
   const headers=new Headers();for(const [k,v] of Object.entries(req.headers)){if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(', '):v)}
   const request=new Request(new URL(path,base),{method:'POST',headers,body:Readable.toWeb(req),duplex:'half',signal:controller.signal});
   const response=await (isAuth?selectedAuth:handler)(request);
   if(controller.signal.aborted){await response.body?.cancel();return}
   res.writeHead(response.status,Object.fromEntries(response.headers));
   if(response.body)await pipeline(Readable.fromWeb(response.body),res,{signal:controller.signal});else res.end();
  }catch{json(res,500,'Não foi possível concluir a operação.')}finally{res.off('close',abort);req.off('aborted',abort);if(isSync)syncs--;else active--;if(isUpload)uploads--}
 });
}
