// Server only. Creates a pending account, never a live CPF-password account.
// No public email, phone, password reset, or confirmation email is required.
import {randomBytes} from 'node:crypto';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createPendingAccountAdmin({url,adminJwt,fetcher=fetch}){
 const origin=new URL(url);
 if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||typeof adminJwt!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(adminJwt))throw Error('Provisionamento indisponível');
 return async ({job_id,alias})=>{
  if(!uuid(job_id)||alias!=='tutor-'+job_id+'@central-exames.invalid')throw Error('Conta inválida');
  // The random bootstrap credential is never returned or persisted by this service.
  // CPF+CPF will be handled by the first-access broker, not the public Auth password endpoint.
  const password=randomBytes(32).toString('base64url')+'!aA1';
  const r=await fetcher(new URL('/auth/v1/admin/users',origin),{method:'POST',headers:{apikey:adminJwt,Authorization:'Bearer '+adminJwt,'Content-Type':'application/json'},body:JSON.stringify({email:alias,email_confirm:true,password,app_metadata:{exames_provision_job:job_id,exames_kind:'tutor_pending'}}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  await r.body?.cancel();
  if(!r.ok)throw Error('Provisionamento não confirmado');
 };
}
export function createOwnerProvisioner({run,createPending}){
 if(typeof run!=='function'||typeof createPending!=='function')throw Error('Provisionamento indisponível');
 return async (identity,clinicId,tutorId)=>{
  if(!uuid(clinicId)||!uuid(tutorId))return 'attention';
  try{
   const j=await run(identity,'ownerProvisionClaim',[clinicId,tutorId]);
   if(['existing','linked','queued','attention'].includes(j.state))return j.state;
   if(j.state!=='create'||!uuid(j.job_id)||j.alias!=='tutor-'+j.job_id+'@central-exames.invalid')return 'attention';
   // Even on timeout or duplicate alias, reconcile the committed Auth result.
   // Never update an existing Auth account or reset its password.
   try{await createPending(j)}catch{}
   const next=await run(identity,'ownerProvisionClaim',[clinicId,tutorId]);
   return ['existing','linked','queued','attention'].includes(next.state)?next.state:'queued';
  }catch{return 'queued'}
 };
}
