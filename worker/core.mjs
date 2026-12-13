// Transport-independent Cloudflare Worker core. No Linux modules or privileged public RPC.
import {createAuthVerifier,createDbAdapter,createGateway} from '../server/gateway.mjs';
import {createStaffAuth} from '../server/staff-auth.mjs';
import {createWorkerPool} from './db.mjs';
const project='https://yowtiubkjsrnihmyblgl.supabase.co';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const safe={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"};
const response=(status,error)=>Response.json({error},{status,headers:safe});
const protect=r=>{const h=new Headers(r.headers);for(const [k,v] of Object.entries(safe))h.set(k,v);return new Response(r.body,{status:r.status,headers:h})};
const key=x=>{if(typeof x!=='string'||! /^[0-9a-f]{64}$/i.test(x))throw Error('Chave inválida');return Buffer.from(x,'hex')};
export function createWorker({makeClient,fetcher=fetch}){
 return {async fetch(req,env){
  let pool;
  try{
   const url=new URL(req.url);
   if(env.EXAMES_HOMOLOGATION!=='true'||env.EXAMES_EDGE_ENABLED!=='true'||env.SUPABASE_URL!==project||!uuid.test(env.EXAMES_CLINIC_ID||'')||!env.EXAMES_ORIGIN||new URL(env.EXAMES_ORIGIN).origin!==url.origin||url.protocol!=='https:'||!env.SUPABASE_PUBLISHABLE_KEY||!env.HYPERDRIVE?.connectionString)return response(503,'Homologação indisponível');
   const p=url.pathname;
   if(url.search)return response(400,'Consulta inválida');
   if(req.method==='GET'){
    if(p==='/healthz')return Response.json({status:'ok',mode:'homologation'},{headers:safe});
    if(p==='/api/config')return Response.json({clinicId:env.EXAMES_CLINIC_ID,reportsEnabled:false,ownerEnabled:false,syncEnabled:false,resumableEnabled:false},{headers:safe});
    if(p==='/'||/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css)$/.test(p)){if(!env.ASSETS)return response(503,'Interface indisponível');return protect(await env.ASSETS.fetch(req))}
    return response(404,'Rota indisponível');
   }
   if(!['/api/auth','/api/exams'].includes(p))return response(p.startsWith('/api/reports/')||p==='/api/owner/login'||p==='/api/sync/wait'?503:404,'Rota indisponível');
   if(req.method!=='POST')return response(405,'Método inválido');
   if(req.headers.get('Origin')!==url.origin)return response(403,'Origem não permitida');
   // Require a platform rate-limit binding; no per-isolate counters or spoofed forwarded headers.
   const ip=req.headers.get('CF-Connecting-IP');
   const limiter=p==='/api/auth'?env.AUTH_LIMIT:env.API_LIMIT;
   if(!ip||typeof limiter?.limit!=='function')return response(503,'Proteção indisponível');
   if(!(await limiter.limit({key:ip})).success)return response(429,'Aguarde antes de tentar novamente');
   const options={url:project,publishableKey:env.SUPABASE_PUBLISHABLE_KEY,fetcher};
   const verify=createAuthVerifier(options);
   if(p==='/api/auth')return protect(await createStaffAuth({...options,verify})(req));
   pool=createWorkerPool({makeClient:()=>makeClient(env.HYPERDRIVE.connectionString)});
   const db=createDbAdapter(pool);
   const run=(identity,operation,args)=>{if(args[0]!==env.EXAMES_CLINIC_ID||['owner','ownerContext','ownerProofStatus','ownerAssistedBegin','ownerAssistedReconcile','ownerAssistedFinish','ownerRevoke','ownerProvisionClaim'].includes(operation))throw Object.assign(Error('Acesso negado'),{status:403});return db(identity,operation,args)};
   const api=createGateway({verify,run,lookupKey:key(env.EXAMES_CPF_LOOKUP_KEY),encryptionKey:key(env.EXAMES_CPF_ENCRYPTION_KEY),offlineKey:env.EXAMES_OFFLINE_HOMOLOGATION==='true'?key(env.EXAMES_OFFLINE_KEY):null});
   return protect(await api(req));
  }catch{return response(503,'Homologação indisponível')}finally{if(pool)await pool.close()}
 }};
}
