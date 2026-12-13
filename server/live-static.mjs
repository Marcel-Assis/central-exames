import {readFile} from 'node:fs/promises';import {resolve} from 'node:path';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createLiveStatic({dir,clinicId,reportsEnabled=false,ownerEnabled=false,ownerProofEnabled=false,resumableEnabled=false,syncEnabled=false,ownerCpfEnabled=false,ownerActivationEnabled=false}){
 if(!uuid(clinicId))throw Error('Clínica não configurada');const root=resolve(dir);
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"};
 return async path=>{
  if(path==='/api/config')return Response.json({clinicId,reportsEnabled,...(ownerEnabled?{ownerEnabled:true}:{}),...(ownerProofEnabled?{ownerProofEnabled:true}:{}),...(resumableEnabled?{resumableEnabled:true}:{}),...(syncEnabled?{syncEnabled:true}:{}),...(ownerCpfEnabled?{ownerCpfEnabled:true}:{}),...(ownerActivationEnabled?{ownerActivationEnabled:true}:{})},{headers});
  const file=path==='/'?'index.html':/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css)$/.test(path)?path.slice(1):null;
  if(!file)return new Response(null,{status:404,headers});
  try{return new Response(await readFile(resolve(root,file)),{headers:{...headers,'Content-Type':file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8'}})}catch{return new Response(null,{status:404,headers})}
 };
}
