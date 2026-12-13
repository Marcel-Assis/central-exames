// Privileged server-only activation. No session is issued by this endpoint.
import {createHmac} from 'node:crypto';
import {normalizeCpf} from './cpf.mjs';
import {activationDigest,provisionalMatches,validateOwnerPassword} from './owner-first-access.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const statements={target:'select exames_private.owner_activation_target($1,$2,$3) as result',begin:'select exames_private.owner_activation_begin($1,$2,$3,$4,$5) as result',finish:'select exames_private.owner_activation_finish($1,$2,$3,$4,$5,$6) as result'};
export function createActivationDb(pool){
 return async(op,args)=>{
  if(!Object.hasOwn(statements,op))throw Error('Operação inválida');
  const c=await pool.connect();let discard=false;
  try{await c.query('begin');await c.query('set local role exames_owner_login');const r=await c.query(statements[op],args);await c.query('commit');return r.rows[0]?.result??null}
  catch(e){try{await c.query('rollback')}catch{discard=true}throw e}finally{c.release(discard)}
 };
}
export function createPasswordAdmin({url,adminJwt,fetcher=fetch}){
 const origin=new URL(url);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||typeof adminJwt!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(adminJwt))throw Error('Auth administrativo indisponível');
 return async(id,password)=>{
  if(!uuid(id))throw Error('Conta inválida');
  const r=await fetcher(new URL('/auth/v1/admin/users/'+id,origin),{method:'PUT',headers:{apikey:adminJwt,Authorization:'Bearer '+adminJwt,'Content-Type':'application/json'},body:JSON.stringify({password}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok){await r.body?.cancel();throw Error('Alteração não confirmada')}
  const data=await r.json();if(data.id!==id)throw Error('Alteração não confirmada');
 };
}
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const denied=()=>reply(401,{error:'Não foi possível confirmar o acesso. Confira os dados ou procure a clínica.'});
export function createOwnerActivation({clinicId,lookupKey,proofKey,db,changePassword,now=Date.now}){
 if(!uuid(clinicId)||!Buffer.isBuffer(lookupKey)||lookupKey.length!==32||!Buffer.isBuffer(proofKey)||proofKey.length!==32||proofKey.equals(lookupKey)||typeof db!=='function'||typeof changePassword!=='function')throw Error('Ativação indisponível');
 const attempts=new Map();
 return async req=>{
  try{
   if(req.method!=='POST')return reply(405,{error:'Método inválido'});
   if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||!req.body)return denied();
   const parts=[];let size=0;for await(const chunk of req.body){size+=chunk.byteLength;if(size>4096)return reply(413,{error:'Solicitação inválida'});parts.push(chunk)}
   let d,cpf;try{d=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!d||Array.isArray(d)||Object.keys(d).some(k=>!['cpf','password','code','newPassword','purpose'].includes(k))||!['activate','recover'].includes(d.purpose)||typeof d.code!=='string'||!/^[a-f0-9]{32}$/.test(d.code))throw Error();cpf=normalizeCpf(d.cpf);if(!provisionalMatches(cpf,d.password))throw Error();validateOwnerPassword(cpf,d.newPassword)}catch{return denied()}
   const lookup=createHmac('sha256',lookupKey).update('central-exames:cpf:'+clinicId+':'+cpf).digest();
   const t=now();for(const [k,v] of attempts)if(v.until<=t)attempts.delete(k);const k=lookup.toString('hex'),v=attempts.get(k);if(v&&v.count>=5||!v&&attempts.size>=2048)return reply(429,{error:'Aguarde antes de tentar novamente.'});attempts.set(k,{count:(v?.count||0)+1,until:v?.until||t+900000});
   const target=await db('target',[clinicId,lookup,d.purpose]);if(!uuid(target?.id)||!uuid(target?.tutor_id))return denied();
   const digest=activationDigest({clinicId,tutorId:target.tutor_id,purpose:d.purpose,code:d.code,key:proofKey});
   const claim=await db('begin',[clinicId,lookup,target.tutor_id,d.purpose,digest]);if(claim?.id!==target.id||!uuid(claim?.proof_id))return denied();
   // Any ambiguous provider response leaves the persisted claim unresolved;
   // no further password update or proof reissue is allowed automatically.
   await changePassword(target.id,d.newPassword);
   const done=await db('finish',[clinicId,lookup,target.tutor_id,d.purpose,claim.proof_id,target.id]);
   if(done!==true)return denied();
   return reply(200,{data:{ok:true}});
  }catch{return reply(503,{error:'Ativação não confirmada. Procure a clínica antes de tentar novamente.'})}
 };
}
