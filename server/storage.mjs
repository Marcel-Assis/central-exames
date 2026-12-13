// Server only. Fixed private bucket, no signed URL or overwrite.
import {createReadStream} from 'node:fs';import {stat} from 'node:fs/promises';import {createHash} from 'node:crypto';
const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/;
export function createStorage({url,serviceRoleJwt,fetcher=fetch}){
 const origin=new URL(url);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(serviceRoleJwt||''))throw Error('Storage não configurado');
 const path=(key,read=false)=>{if(!keyPattern.test(key))throw Error('Objeto inválido');return new URL('/storage/v1/object/'+(read?'authenticated/':'')+'central-exames-laudos/'+key,origin)};
 const headers={apikey:serviceRoleJwt,Authorization:'Bearer '+serviceRoleJwt};
 const request=(key,read,options)=>fetcher(path(key,read),{...options,headers:{...headers,...options.headers},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(180000)});
 const read=async key=>{const r=await request(key,true,{method:'GET',headers:{'Accept-Encoding':'identity'}});if(r.status!==200||!r.body||r.headers.has('Content-Range')||!['','identity'].includes((r.headers.get('Content-Encoding')||'').toLowerCase())){await r.body?.cancel();throw Error('Arquivo indisponível')}return r};
 return {
  async put(key,source){const s=await stat(source);if(!s.isFile()||s.size<=0)throw Error('Documento inválido');const body=createReadStream(source);try{const r=await request(key,false,{method:'POST',body,duplex:'half',headers:{'Content-Type':'application/pdf','Content-Length':String(s.size),'x-upsert':'false','Cache-Control':'no-store'}});if(!r.ok){await r.body?.cancel();throw Object.assign(Error('Falha no armazenamento'),{status:r.status===413?413:503})}await r.body?.cancel()}finally{body.destroy()}},
  async verify(key,checksum,bytes){if(!Buffer.isBuffer(checksum)||checksum.length!==32||!Number.isSafeInteger(bytes)||bytes<=0)throw Error('Integridade inválida');const r=await read(key),h=createHash('sha256');let n=0;for await(const chunk of r.body){n+=chunk.byteLength;h.update(chunk);if(n>bytes)return false}return n===bytes&&h.digest().equals(checksum)},
  async read(key){return read(key)}
 };
}
