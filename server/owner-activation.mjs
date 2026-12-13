// Server-only Auth administrative update; no public activation route.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export function createPasswordAdmin({url,adminJwt,fetcher=fetch}){
 const origin=new URL(url);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||typeof adminJwt!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(adminJwt))throw Error('Auth administrativo indisponível');
 return async(id,password)=>{
  if(!uuid(id))throw Error('Conta inválida');
  const r=await fetcher(new URL('/auth/v1/admin/users/'+id,origin),{method:'PUT',headers:{apikey:adminJwt,Authorization:'Bearer '+adminJwt,'Content-Type':'application/json'},body:JSON.stringify({password}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok){await r.body?.cancel();throw Error('Alteração não confirmada')}
  const data=await r.json();if(data.id!==id)throw Error('Alteração não confirmada');
 };
}

// Prove the original password was applied via Auth, not by writing it again.
// The proof session is never returned; the final transaction advances session_floor.
export function createPasswordConfirmation({url,publishableKey,verify,fetcher=fetch}){
 const origin=new URL(url);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||!publishableKey||typeof verify!=='function')throw Error('Auth indisponível');
 return async(id,alias,password)=>{
  if(!uuid(id)||typeof alias!=='string'||!/^tutor-[0-9a-f-]{36}@central-exames\.invalid$/.test(alias))return false;
  const r=await fetcher(new URL('/auth/v1/token?grant_type=password',origin),{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({email:alias,password}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok){await r.body?.cancel();return false}
  const data=await r.json();if(typeof data.access_token!=='string')return false;
  const token=data.access_token;
  try{return (await verify(token))?.id===id}
  finally{
   // Retire the temporary proof session. Never return or persist either token.
   const ended=await fetcher(new URL('/auth/v1/logout?scope=local',origin),{method:'POST',headers:{apikey:publishableKey,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
   await ended.body?.cancel();if(!ended.ok)throw Error('Sessão de confirmação não encerrada');
  }
 };
}
