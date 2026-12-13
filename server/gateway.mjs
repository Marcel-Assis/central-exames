// Server-only HTTP handler, adapter-injected. No server is deployed by this module.
import {createHmac,randomBytes} from 'node:crypto';
import {protectCpf} from './cpf.mjs';
import {provisionalMatches,validateOwnerPassword} from './owner-first-access.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fail=(status,message)=>Object.assign(new Error(message),{status});
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function fields(o,allowed){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw fail(400,'Solicitação inválida');
}
async function readBody(req){
 const reader=req.body?.getReader();if(!reader)throw fail(400,'Solicitação inválida');
 const chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>32768){await reader.cancel();throw fail(413,'Solicitação muito grande')}chunks.push(value)}}finally{reader.releaseLock()}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fail(400,'Solicitação inválida')}
}
export function createAuthVerifier({url,publishableKey,fetcher=fetch,now=()=>Date.now()}){
 const origin=new URL(url);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password||!publishableKey)throw Error('Configuração Auth inválida');
 return async token=>{
  if(typeof token!=='string'||token.length>8192||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))throw fail(401,'Sessão inválida');
  // Auth validates the original signed access token. Decode only AFTER successful verification.
  let response;try{response=await fetcher(new URL('/auth/v1/user',origin),{headers:{apikey:publishableKey,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(5000)})}catch{throw fail(503,'Autenticação indisponível')}
  if(response.status===401||response.status===403)throw fail(401,'Sessão inválida');
  if(!response.ok)throw fail(503,'Autenticação indisponível');
  let user,claims;try{user=await response.json();claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'))}catch{throw fail(401,'Sessão inválida')}
  if(!uuid(user?.id)||claims.sub!==user.id||!uuid(claims.session_id)||claims.iss!==origin.origin+'/auth/v1'||claims.role!=='authenticated'||claims.aud!=='authenticated'||user.is_anonymous!==false||claims.is_anonymous!==false||!Number.isFinite(claims.exp)||claims.exp<=now()/1000||!['aal1','aal2'].includes(claims.aal))throw fail(401,'Sessão inválida');
  return {id:user.id,sessionId:claims.session_id,aal:claims.aal};
 };
}
const queries={
 register:'select exames_private.gateway_register($1,$2,$3,$4,$5,$6,$7::jsonb) as result',
 change:'select exames_private.gateway_change($1,$2,$3,$4::jsonb) as result',
 staff:'select exames_private.gateway_staff_list($1,$2,$3,$4,$5,$6) as result',
 owner:'select exames_private.gateway_owner_list($1,$2,$3,$4) as result',
 members:'select exames_private.gateway_members($1) as result',
 memberSave:'select exames_private.gateway_member_save($1,$2,$3::jsonb) as result',
 ownerProofStatus:'select exames_private.gateway_owner_proof_status($1,$2) as result',
 ownerAssistedBegin:'select exames_private.gateway_owner_assisted_begin($1,$2,$3,$4,$5,$6) as result',
 ownerAssistedReconcile:'select exames_private.gateway_owner_assisted_reconcile($1,$2,$3,$4,$5) as result',
 ownerAssistedFinish:'select exames_private.gateway_owner_assisted_finish($1,$2,$3,$4,$5,$6) as result',
 ownerRevoke:'select exames_private.gateway_owner_revoke($1,$2,$3) as result',
 ownerProvisionClaim:'select exames_private.gateway_owner_provision_claim($1,$2) as result',
 ownerContext:'select exames_private.gateway_owner_context($1) as result',
 catalog:'select exames_private.gateway_catalog($1) as result',
 catalogSave:'select exames_private.gateway_catalog_save($1,$2,$3::jsonb) as result',
 queue:'select exames_private.gateway_queue($1,$2,$3::jsonb,$4,$5) as result',
 record:'select exames_private.gateway_record($1,$2) as result',
 recordUpdate:'select exames_private.gateway_record_update($1,$2,$3,$4,$5::jsonb) as result',
 syncStatus:'select exames_private.gateway_sync_status($1) as result',
 context:'select exames_private.gateway_context($1) as result',
 lookup:'select exames_private.gateway_lookup($1,$2) as result',
 reportPreflight:'select exames_private.gateway_report_preflight($1,$2,$3) as result',
 reportStage:'select exames_private.gateway_report_stage($1,$2,$3,$4,$5) as result',
 reportReconcile:'select exames_private.gateway_report_reconcile($1,$2,$3) as result',
 reportFinalize:'select exames_private.gateway_report_finalize($1,$2,$3,$4,$5,$6,$7) as result',
 reportWithdraw:'select exames_private.gateway_report_withdraw($1,$2,$3,$4) as result',
 reportRead:'select exames_private.gateway_report_read($1,$2,$3,$4,$5) as result'
};
// A pg-compatible pool is provided by the future runtime. Login must only inherit SET ROLE to exames_gateway.
export function createDbAdapter(pool){
 return async (identity,operation,args)=>{
  if(!Object.hasOwn(queries,operation)||!uuid(identity.id)||!uuid(identity.sessionId)||!['aal1','aal2'].includes(identity.aal))throw fail(401,'Sessão inválida');
  const c=await pool.connect();let discard=false;
  try{
   await c.query('begin');await c.query('set local role exames_gateway');
   await c.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.session_id',$2,true),set_config('request.jwt.claim.aal',$3,true)",[identity.id,identity.sessionId,identity.aal]);
   const r=await c.query(queries[operation],args);await c.query('commit');return r.rows[0].result;
  }catch(e){try{await c.query('rollback')}catch{discard=true}throw e}finally{c.release(discard)}
 };
}
const stages=['requested','waiting','processing','review','published','cancelled'];
export function createGateway({verify,run,lookupKey,encryptionKey,keyVersion=1,proofKey=null,changeOwnerPassword=null,confirmOwnerPassword=null,provisionOwner=null,offlineKey=null}){
 if(typeof verify!=='function'||typeof run!=='function'||!Buffer.isBuffer(lookupKey)||lookupKey.length!==32||!Buffer.isBuffer(encryptionKey)||encryptionKey.length!==32||lookupKey.equals(encryptionKey)||!Number.isSafeInteger(keyVersion)||keyVersion<1)throw Error('Configuração incompleta');
 return async req=>{
  try{
   if(req.method!=='POST')return reply(405,{error:'Método não permitido'});
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))throw fail(415,'Formato inválido');
   const token=/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/.exec(req.headers.get('authorization')||'')?.[1];if(!token)throw fail(401,'Sessão inválida');
   const identity=await verify(token);if(!identity||!uuid(identity.id)||!uuid(identity.sessionId)||!['aal1','aal2'].includes(identity.aal))throw fail(401,'Sessão inválida');
   const body=await readBody(req);fields(body,['clinicId','operation','data']);const {clinicId,operation,data}=body;
   if(!uuid(clinicId)||!['register','change','staff','owner','context','lookup','queue','record','recordUpdate','catalog','catalogSave','members','memberSave','ownerContext','ownerProofStatus','ownerAssistedActivate','ownerAssistedReconcile','ownerRevoke','ownerProvisionRetry'].includes(operation))throw fail(400,'Solicitação inválida');
   if(!['owner','ownerContext'].includes(operation)&&identity.aal!=='aal2')throw fail(403,'Acesso negado');
   let args;
   if(['ownerProofStatus','ownerAssistedActivate','ownerAssistedReconcile','ownerRevoke','ownerProvisionRetry'].includes(operation)){
    if(operation==='ownerProvisionRetry'){
     if(typeof provisionOwner!=='function')throw fail(503,'Criação de conta indisponível');
     fields(data,['tutorId']);if(!uuid(data.tutorId))throw fail(400,'Cadastro inválido');
     // Explicitly authorize management before invoking external provider.
     await run(identity,'ownerProofStatus',[clinicId,data.tutorId]);
     const state=await provisionOwner(identity,clinicId,data.tutorId);
     return reply(200,{data:{state:['linked','existing','queued','attention'].includes(state)?state:'queued'}});
    }
    if(typeof changeOwnerPassword!=='function')throw fail(503,'Ativação indisponível');
    fields(data,['ownerAssistedActivate','ownerAssistedReconcile'].includes(operation)?['tutorId','purpose','confirmed','cpf','password','newPassword']:operation==='ownerRevoke'?['tutorId','reason']:['tutorId']);
    if(!uuid(data.tutorId))throw fail(400,'Cadastro inválido');
    if(['ownerAssistedActivate','ownerAssistedReconcile'].includes(operation)){
     let lookup;try{if(data.confirmed!==true||!['activate','recover'].includes(data.purpose)||!provisionalMatches(data.cpf,data.password))throw Error();validateOwnerPassword(data.cpf,data.newPassword);lookup=protectCpf(data.cpf,clinicId,lookupKey,encryptionKey,keyVersion).lookup}catch{throw fail(400,'Confirmação necessária')}
     // Keyed commitment to the exact attempted password; never persist plaintext.
     const marker=createHmac('sha256',encryptionKey).update(JSON.stringify(['central-exames:assisted-reconcile:v1',clinicId.toLowerCase(),data.tutorId.toLowerCase(),data.purpose,data.newPassword])).digest();
     const reconciling=operation==='ownerAssistedReconcile';
     if(reconciling&&typeof confirmOwnerPassword!=='function')throw fail(503,'Confirmação indisponível');
     const claim=await run(identity,reconciling?'ownerAssistedReconcile':'ownerAssistedBegin',reconciling?[clinicId,data.tutorId,lookup,data.purpose,marker]:[clinicId,data.tutorId,lookup,data.purpose,marker,true]);
     if(!uuid(claim?.id)||!uuid(claim?.proof_id))throw fail(403,'Acesso negado');
     try{if(reconciling){if(await confirmOwnerPassword(claim.id,claim.alias,data.newPassword)!==true)throw Error()}else await changeOwnerPassword(claim.id,data.newPassword)}catch{throw fail(503,'Ativação não confirmada')}
     const ok=await run(identity,'ownerAssistedFinish',[clinicId,data.tutorId,lookup,data.purpose,claim.proof_id,claim.id]);
     if(ok!==true)throw fail(409,'Ativação não confirmada');
     return reply(200,{data:{ok:true}});
    }
    if(operation==='ownerRevoke'){if(typeof data.reason!=='string'||!data.reason.trim()||data.reason.length>240)throw fail(400,'Motivo obrigatório');args=[clinicId,data.tutorId,data.reason.trim()]}
    else args=[clinicId,data.tutorId];
   }
   else if(operation==='members'||operation==='ownerContext'){fields(data,[]);args=[clinicId]}
   else if(operation==='memberSave'){fields(data,['revision','command']);fields(data.command,['id','name','role','active','permissions','professional_id']);if(!Number.isSafeInteger(data.revision)||data.revision<1||!uuid(data.command.id))throw fail(400,'Cadastro inválido');args=[clinicId,data.revision,JSON.stringify(data.command)]}
   else if(operation==='catalog'){fields(data,[]);args=[clinicId]}
   else if(operation==='catalogSave'){fields(data,['revision','command']);fields(data.command,['kind','id','name','active','days','business_days','type_id','professional_id','laboratory_id','day','description']);if(!Number.isSafeInteger(data.revision)||data.revision<1)throw fail(400,'Configuração inválida');args=[clinicId,data.revision,JSON.stringify(data.command)]}
   else if(operation==='record'){fields(data,['tutorId']);if(!uuid(data.tutorId))throw fail(400,'Cadastro inválido');args=[clinicId,data.tutorId]}
   else if(operation==='recordUpdate'){fields(data,['tutorId','petId','version','record']);fields(data.record,['name','species','breed']);if(!uuid(data.tutorId)||data.petId!=null&&!uuid(data.petId)||!Number.isSafeInteger(data.version)||data.version<1)throw fail(400,'Cadastro inválido');args=[clinicId,data.tutorId,data.petId??null,data.version,JSON.stringify(data.record)]}
   else if(operation==='queue'){fields(data,['cpf','tutor','pet','protocol','stage','urgency','from','to','responsible','limit','offset']);const {cpf,limit=50,offset=0,...filters}=data;if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000||Object.values(filters).some(v=>typeof v!=='string'||v.length>120))throw fail(400,'Filtro inválido');let lookup=null;if(cpf!=null){try{lookup=protectCpf(cpf,clinicId,lookupKey,encryptionKey,keyVersion).lookup}catch{throw fail(400,'CPF inválido')}}args=[clinicId,lookup,JSON.stringify(filters),limit,offset]}
   else if(operation==='context'){fields(data,[]);args=[clinicId]}
   else if(operation==='lookup'){fields(data,['cpf']);let lookup;try{lookup=protectCpf(data.cpf,clinicId,lookupKey,encryptionKey,keyVersion).lookup}catch{throw fail(400,'CPF inválido')}args=[clinicId,lookup]}
   else if(operation==='register'){
    fields(data,['cpf','key','payload']);fields(data.payload,['tutor_name','pet_id','pet_name','types','responsible_professional_id','responsible_laboratory_id','requester_id','executor_professional_id','executor_laboratory_id','realized','confirm_duplicate','recorded_on','expect_new_tutor']);
    if(('recorded_on' in data.payload||'expect_new_tutor' in data.payload)&&(!Buffer.isBuffer(offlineKey)||offlineKey.length!==32))throw fail(403,'Fila offline indisponível');
    if(typeof data.key!=='string'||data.key.length<1||data.key.length>128)throw fail(400,'Solicitação inválida');
    let p;try{p=protectCpf(data.cpf,clinicId,lookupKey,encryptionKey,keyVersion)}catch{throw fail(400,'CPF inválido')}
    args=[clinicId,data.key,p.lookup,p.ciphertext,p.last2,p.keyVersion,JSON.stringify(data.payload)];
   }else if(operation==='change'){
    fields(data,['examId','version','command']);fields(data.command,['kind','date','stage','reason','professional_id','laboratory_id']);
    if(!uuid(data.examId)||!Number.isSafeInteger(data.version)||data.version<1)throw fail(400,'Solicitação inválida');
    args=[clinicId,data.examId,data.version,JSON.stringify(data.command)];
   }else{
    fields(data,operation==='staff'?['protocol','cpf','stage','limit','offset']:['petId','limit','offset']);
    const limit=data.limit??50,offset=data.offset??0;
    if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw fail(400,'Filtro inválido');
    if(operation==='staff'){
     if(data.protocol!=null&&(typeof data.protocol!=='string'||data.protocol.length>64)||data.stage!=null&&!stages.includes(data.stage))throw fail(400,'Filtro inválido');
     let lookup=null;if(data.cpf!=null){try{lookup=protectCpf(data.cpf,clinicId,lookupKey,encryptionKey,keyVersion).lookup}catch{throw fail(400,'CPF inválido')}}
     args=[clinicId,data.protocol??null,lookup,data.stage??null,limit,offset];
    }else{if(data.petId!=null&&!uuid(data.petId))throw fail(400,'Filtro inválido');args=[clinicId,data.petId??null,limit,offset]}
   }
   const result=await run(identity,operation,args);
   if(operation==='context'&&Buffer.isBuffer(offlineKey)&&offlineKey.length===32&&result?.staff?.permissions?.some(p=>['register','publish','correct'].includes(p))){
    return reply(200,{data:{...result,offline:{scope:clinicId.toLowerCase()+':'+identity.id.toLowerCase(),key:createHmac('sha256',offlineKey).update('exames-offline:v1:'+clinicId.toLowerCase()+':'+identity.id.toLowerCase()).digest('base64url')}}});
   }
   if(operation==='register'&&uuid(result?.tutor_id)&&typeof provisionOwner==='function'){
    let account='queued';try{account=await provisionOwner(identity,clinicId,result.tutor_id)}catch{}
    return reply(200,{data:{...result,owner_account:['linked','existing','queued','attention'].includes(account)?account:'queued'}});
   }
   return reply(200,{data:result});
  }catch(e){
   const status=Number.isInteger(e?.status)?e.status:({42501:403,22023:400,'22P02':400,'23505':409,'40001':409,'23503':400,'23514':400})[e?.code]||500;
   return reply(status,{error:({400:'Solicitação inválida',401:'Sessão inválida',403:'Acesso negado',409:'Conflito; atualize e confira a operação',413:'Solicitação muito grande',415:'Formato inválido',503:'Autenticação indisponível'})[status]||'Não foi possível concluir a operação'});
  }
 };
}
