// Fixed Supabase Auth transport, no signup or password recovery endpoints.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const jwt=v=>typeof v==='string'&&v.length<=8192&&/^[-\w]+\.[-\w]+\.[-\w]+$/.test(v);
const fail=status=>Object.assign(Error('Auth indisponível'),{status});
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function body(req){if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||!req.body)throw fail(400);let n=0;const chunks=[];for await(const chunk of req.body){n+=chunk.byteLength;if(n>16384)throw fail(413);chunks.push(chunk)}try{const o=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!o||Array.isArray(o)||typeof o!=='object')throw Error();return o}catch{throw fail(400)}}
function keys(o,allowed){if(Object.keys(o).some(k=>!allowed.includes(k)))throw fail(400)}
export function createStaffAuth({url,publishableKey,verify,fetcher=fetch}){
 const origin=new URL(url);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||!publishableKey||typeof verify!=='function')throw Error('Auth não configurado');
 const call=async(path,token,data)=>{
  let r;try{r=await fetcher(new URL('/auth/v1/'+path,origin),{method:data===undefined?'GET':'POST',headers:{apikey:publishableKey,...(token?{Authorization:'Bearer '+token}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{})},body:data===undefined?undefined:JSON.stringify(data),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)})}catch{throw fail(503)}
  if(!r.ok)throw fail(r.status===429?429:r.status>=500?503:401);
  if(r.status===204||path.startsWith('logout'))return {};
  try{return await r.json()}catch{throw fail(503)}
 };
 const factors=u=>Array.isArray(u?.factors)?u.factors.filter(f=>uuid(f.id)&&f.factor_type==='totp'&&f.status==='verified').map(f=>({id:f.id,name:String(f.friendly_name||'Autenticador').slice(0,80)})):[];
 const session=async token=>{if(!jwt(token))throw fail(401);const who=await verify(token);if(!uuid(who?.id)||!['aal1','aal2'].includes(who.aal))throw fail(401);return who};
 return async req=>{try{
  if(req.method!=='POST')throw fail(405);
  const d=await body(req),op=d.operation;
  if(op==='login'){
   keys(d,['operation','email','password']);if(typeof d.email!=='string'||d.email.length>254||!d.email.includes('@')||typeof d.password!=='string'||!d.password||d.password.length>256)throw fail(400);
   const raw=await call('token?grant_type=password',null,{email:d.email.trim(),password:d.password});
   const access=raw.access_token,who=await session(access);
   const u=await call('user',access);
   return reply(200,{data:{accessToken:access,aal:who.aal,factors:factors(u)}});
  }
  const access=/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/.exec(req.headers.get('authorization')||'')?.[1];const who=await session(access);
  if(op==='logout'){keys(d,['operation']);await call('logout?scope=local',access,{});return reply(200,{data:{ok:true}})}
  if(op==='enroll'){
   keys(d,['operation']);if(who.aal!=='aal1')throw fail(400);
   const u=await call('user',access);if(factors(u).length)throw fail(403);
   const f=await call('factors',access,{factor_type:'totp',friendly_name:'Central de Exames'});
   if(!uuid(f.id)||typeof f.totp?.secret!=='string'||!/^[A-Z2-7]{16,128}$/i.test(f.totp.secret))throw fail(503);
   return reply(200,{data:{factorId:f.id,secret:f.totp.secret}});
  }
  if(op==='verify'){
   keys(d,['operation','factorId','code']);if(!uuid(d.factorId)||typeof d.code!=='string'||!/^\d{6}$/.test(d.code))throw fail(400);
   const challenge=await call('factors/'+d.factorId+'/challenge',access,{});
   if(!uuid(challenge.id))throw fail(503);
   const verified=await call('factors/'+d.factorId+'/verify',access,{challenge_id:challenge.id,code:d.code});
   const next=verified.access_token,identity=await session(next);
   if(identity.id!==who.id||identity.aal!=='aal2')throw fail(401);
   return reply(200,{data:{accessToken:next,aal:'aal2',factors:[]}});
  }
  throw fail(400);
 }catch(e){const status=[400,401,403,405,413,429,503].includes(e?.status)?e.status:503;return reply(status,{error:'Não foi possível autenticar. Confira as informações ou procure a administração.'})}};
}
