// Server-only first-access contract. No Auth endpoint or persistent activation state yet.
import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import {normalizeCpf} from './cpf.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function provisionalMatches(cpf,password){
 try{
  const a=normalizeCpf(cpf),b=normalizeCpf(password);
  return timingSafeEqual(Buffer.from(a),Buffer.from(b));
 }catch{return false}
}
export function validateOwnerPassword(cpf,password){
 const normalized=normalizeCpf(cpf);
 if(typeof password!=='string'||password.length<12||password.length>128||password.trim()!==password||password.replace(/\D/g,'')===normalized||/^(.)\1+$/u.test(password))throw Error('Escolha uma senha pessoal diferente do CPF, com pelo menos 12 caracteres.');
 return password;
}
// Proposed proof of identity after in-person confirmation; not an additional permanent password.
// Random one-time value. Store only a keyed digest, never the value.
export function activationDigest({clinicId,tutorId,purpose,code,key}){
 if(!uuid(clinicId)||!uuid(tutorId)||!['activate','recover'].includes(purpose)||typeof code!=='string'||!/^[a-f0-9]{32}$/.test(code)||!Buffer.isBuffer(key)||key.length!==32)throw Error('Ativação indisponível');
 return createHmac('sha256',key).update('central-exames:owner-proof:v1:'+clinicId.toLowerCase()+':'+tutorId.toLowerCase()+':'+purpose+':'+code).digest();
}
export function newActivation({clinicId,tutorId,purpose,key,now=Date.now()}){
 if(!Number.isFinite(now))throw Error('Ativação indisponível');
 const code=randomBytes(16).toString('hex');
 return {code,digest:activationDigest({clinicId,tutorId,purpose,code,key}),expiresAt:new Date(now+24*60*60*1000).toISOString()};
}
export function proofMatches(input,storedDigest){
 try{return Buffer.isBuffer(storedDigest)&&storedDigest.length===32&&timingSafeEqual(activationDigest(input),storedDigest)}catch{return false}
}
// The future database transaction must verify expiry, attempt budget and single-use;
// must not authorize data based on provisionalMatches or proofMatches alone.
