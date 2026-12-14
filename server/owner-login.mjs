// Pre-authentication resolver has its own restricted role; no clinical table access.
import {createHmac,randomUUID} from 'node:crypto';
import {normalizeCpf} from './cpf.mjs';
import {provisionalMatches} from './owner-first-access.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const denied=()=>reply(401,{error:'Não foi possível entrar. Confira as informações ou procure a clínica.'});
export function createOwnerLoginResolver(pool){
 return async(clinic,lookup)=>{
  const c=await pool.connect();let discard=false;
  try{await c.query('begin');await c.query('set local role exames_owner_login');const r=await c.query('select exames_private.owner_login_resolve($1,$2) as result',[clinic,lookup]);await c.query('commit');return r.rows[0]?.result??null}
  catch(e){try{await c.query('rollback')}catch{discard=true}throw e}finally{c.release(discard)}
 };
}
export function createOwnerLogin({clinicId,lookupKey,resolve,url,publishableKey,verify,run,fetcher=fetch,now=Date.now,limitAttempt}){
 const origin=new URL(url);if(!uuid(clinicId)||!Buffer.isBuffer(lookupKey)||lookupKey.length!==32||origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||!publishableKey||typeof resolve!=='function'||typeof verify!=='function'||typeof run!=='function')throw Error('Login de tutor indisponível');
 const attempts=new Map();const windowMs=15*60*1000;
 const limit=lookup=>{const t=now();for(const [k,v] of attempts)if(v.until<=t)attempts.delete(k);const k=lookup.toString('hex'),v=attempts.get(k);if(v&&v.count>=5||!v&&attempts.size>=2048)return false;attempts.set(k,{count:(v?.count||0)+1,until:v?.until||t+windowMs});return true};
 return async req=>{
  try{
   if(req.method!=='POST')return reply(405,{error:'Método inválido'});
   if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||!req.body)return denied();
   const chunks=[];let size=0;for await(const chunk of req.body){size+=chunk.byteLength;if(size>4096)return reply(413,{error:'Solicitação inválida'});chunks.push(chunk)}
   let d,cpf;try{d=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!d||Array.isArray(d)||Object.keys(d).some(k=>!['cpf','password'].includes(k))||typeof d.password!=='string'||!d.password||d.password.length>128)throw Error();cpf=normalizeCpf(d.cpf)}catch{return denied()}
   const lookup=createHmac('sha256',lookupKey).update('central-exames:cpf:'+clinicId+':'+cpf).digest();
   if(!(limitAttempt?await limitAttempt(lookup):limit(lookup)))return reply(429,{error:'Aguarde antes de tentar novamente.'});
   // Pending/revoked accounts never resolve. CPF alone never authenticates.
   if(provisionalMatches(cpf,d.password))return denied();
   const account=await resolve(clinicId,lookup);
   const known=uuid(account?.id)&&/^tutor-[0-9a-f-]{36}@central-exames\.invalid$/.test(account?.alias||'');
   const alias=known?account.alias:'tutor-'+randomUUID()+'@central-exames.invalid';
   const r=await fetcher(new URL('/auth/v1/token?grant_type=password',origin),{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({email:alias,password:d.password}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!r.ok){await r.body?.cancel();return r.status===429?reply(429,{error:'Aguarde antes de tentar novamente.'}):r.status>=500?reply(503,{error:'Acesso temporariamente indisponível'}):denied()}
   const raw=await r.json();if(!known||typeof raw.access_token!=='string')return denied();
   const identity=await verify(raw.access_token);if(identity?.id!==account.id)return denied();
   // Re-check actual session, active clinic, verified account before returning token.
   await run(identity,'ownerContext',[clinicId]);
   return reply(200,{data:{accessToken:raw.access_token,aal:identity.aal,factors:[]}});
  }catch(e){return e?.code==='42501'||[401,403].includes(e?.status)?denied():reply(503,{error:'Acesso temporariamente indisponível'})}
 };
}
