// Server-side hints, bound to the single configured clinic. No patient data.
import {randomUUID} from 'node:crypto';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export const channel='exames_change_v1';
export function createChangeBus(clinicId){
 if(!uuid(clinicId))throw Error('Clínica inválida');
 const epoch=randomUUID();let revision=0,healthy=false;const waiters=new Set();
 const snapshot=()=>({cursor:epoch+':'+revision,healthy});
 const advance=()=>{revision++;for(const wake of [...waiters])wake()};
 const setHealthy=value=>{if(healthy!==!!value){healthy=!!value;advance()}};
 const notify=(payload)=>{if(payload===clinicId)advance()};
 const wait=(cursor,{signal,timeout=20000}={})=>new Promise(resolve=>{
  if(signal?.aborted||cursor!==snapshot().cursor){resolve(snapshot());return}
  let timer;const finish=()=>{clearTimeout(timer);waiters.delete(finish);signal?.removeEventListener('abort',finish);resolve(snapshot())};
  waiters.add(finish);signal?.addEventListener('abort',finish,{once:true});timer=setTimeout(finish,timeout);
  if(signal?.aborted||cursor!==snapshot().cursor)finish();
 });
 return {clinicId,snapshot,setHealthy,notify,wait};
}
// A dedicated session-mode pg Client, never a transaction pooler connection.
// Listener loss is a degraded mode, not a reason to stop exam registration.
export function startPgListener({makeClient,bus,retryMs=3000,pingMs=15000,pingTimeoutMs=5000}){
 if(![retryMs,pingMs,pingTimeoutMs].every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Intervalo inválido');
 let stopped=false,current=null,timer,pingTimer,deadline;
 const clearPing=()=>{clearTimeout(pingTimer);clearTimeout(deadline);pingTimer=deadline=undefined};
 const retry=()=>{if(!stopped&&!timer)timer=setTimeout(()=>{timer=undefined;void connect()},retryMs)};
 const disconnect=c=>{if(current!==c)return;current=null;clearPing();bus.setHealthy(false);void Promise.resolve().then(()=>c.end()).catch(()=>{});retry()};
 // An apparently connected TCP socket can stop delivering notifications.
 const heartbeat=c=>{if(stopped||current!==c)return;pingTimer=setTimeout(async()=>{
  if(stopped||current!==c)return;
  deadline=setTimeout(()=>disconnect(c),pingTimeoutMs);
  try{await c.query('SELECT 1');if(stopped||current!==c)return;clearTimeout(deadline);deadline=undefined;heartbeat(c)}catch{disconnect(c)}
 },pingMs)};
 async function connect(){
  if(stopped||current)return;
  let c;
  try{c=makeClient();current=c;c.on('error',()=>disconnect(c));c.on('end',()=>disconnect(c));c.on('notification',n=>{if(current===c&&n.channel===channel)bus.notify(n.payload)});
   await c.connect();if(stopped||current!==c){await c.end().catch(()=>{});return}
   await c.query('LISTEN '+channel);if(!stopped&&current===c){bus.setHealthy(true);heartbeat(c)}
  }catch{if(c&&current===c)disconnect(c);else retry()}
 }
 void connect();
 return async()=>{stopped=true;clearTimeout(timer);timer=undefined;clearPing();bus.setHealthy(false);const c=current;current=null;if(c)await c.end().catch(()=>{})};
}
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function createSyncRoutes({verify,run,bus,enabled=false}){
 return async req=>{
  try{
   if(!enabled||!bus)return reply(503,{error:'Sincronização indisponível'});
   if(req.method!=='POST')return reply(405,{error:'Método inválido'});
   const token=/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/.exec(req.headers.get('authorization')||'')?.[1];
   if(!token||token.length>8192)return reply(401,{error:'Sessão inválida'});
   const clinic=req.headers.get('x-clinic-id'),cursor=req.headers.get('x-sync-cursor')||'';
   if(!uuid(clinic)||clinic!==bus.clinicId)return reply(403,{error:'Acesso negado'});
   if(cursor&&!/^[0-9a-f-]{36}:\d{1,16}$/.test(cursor))return reply(400,{error:'Consulta inválida'});
   const authorize=async()=>{const identity=await verify(token);if(!uuid(identity?.id)||!uuid(identity?.sessionId))throw Object.assign(Error(),{status:401});if(identity.aal!=='aal2')throw Object.assign(Error(),{status:403});return {identity,status:await run(identity,'syncStatus',[clinic])}};
   let auth=await authorize();
   if(req.signal.aborted)return reply(503,{error:'Consulta interrompida'});
   // Capture the notification cursor before the final permission check. Changes
   // during the check will be observed on the next request, never silently skipped.
   const snap=await bus.wait(cursor,{signal:req.signal});
   if(req.signal.aborted)return reply(503,{error:'Consulta interrompida'});
   if(cursor===snap.cursor||cursor)auth=await authorize();
   return reply(200,{data:{...snap,...auth.status}});
  }catch(e){const status=[401,403,429,503].includes(e?.status)?e.status:e?.code==='42501'?403:503;return reply(status,{error:'Sincronização indisponível'})}
 };
}
