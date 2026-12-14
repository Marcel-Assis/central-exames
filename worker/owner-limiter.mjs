// Internal Durable Object binding, one SQLite-backed object per clinic.
// No public route, raw CPF, IP, password, or Auth token enters this storage.
const hex=/^[0-9a-f]{64}$/;
export function createPersistentAttemptLimiter(namespace,clinic){
 return async lookup=>{
  if(!Buffer.isBuffer(lookup)||lookup.length!==32)throw Error('Identificador inválido');
  const stub=namespace.get(namespace.idFromName('owner-attempts:'+clinic));
  const r=await stub.fetch('https://internal.invalid/attempt',{method:'POST',body:lookup.toString('hex')});
  if(r.status===429)return false;
  if(r.status!==204)throw Error('Proteção indisponível');
  return true;
 };
}
export class OwnerAttempts {
 constructor(ctx){this.storage=ctx.storage;this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS attempts (digest TEXT PRIMARY KEY, count INTEGER NOT NULL, until_ms INTEGER NOT NULL)');this.sql.exec('CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(until_ms)')}
 async fetch(req){
  if(req.method!=='POST'||new URL(req.url).pathname!=='/attempt')return new Response(null,{status:404});
  // Internal caller sends exactly 64 ASCII hex characters. Cap read before allocation.
  const reader=req.body?.getReader();if(!reader)return new Response(null,{status:400});
  let bytes=0,parts=[];try{for(;;){const r=await reader.read();if(r.done)break;bytes+=r.value.length;if(bytes>64){await reader.cancel();return new Response(null,{status:400})}parts.push(r.value)}}finally{reader.releaseLock()}
  const digest=Buffer.concat(parts).toString('ascii');if(!hex.test(digest))return new Response(null,{status:400});
  const now=Date.now(),until=now+15*60*1000;
  const accepted=this.storage.transactionSync(()=>{
   this.sql.exec('DELETE FROM attempts WHERE until_ms <= ?',now);
   const row=this.sql.exec('SELECT count FROM attempts WHERE digest = ?',digest).toArray()[0];
   if(row){if(row.count>=5)return false;this.sql.exec('UPDATE attempts SET count = count+1 WHERE digest = ?',digest);return true}
   if(this.sql.exec('SELECT count(*) AS n FROM attempts').one().n>=2048)return false;
   this.sql.exec('INSERT INTO attempts(digest,count,until_ms) VALUES(?,1,?)',digest,until);return true;
  });
  // Alarm bounds retention even if there are no future attempts. A failure fails closed.
  const alarm=await this.storage.getAlarm();if(alarm===null)await this.storage.setAlarm(until);
  return new Response(null,{status:accepted?204:429});
 }
 async alarm(){
  this.sql.exec('DELETE FROM attempts WHERE until_ms <= ?',Date.now());
  const next=this.sql.exec('SELECT min(until_ms) AS next FROM attempts').one().next;
  if(next!==null)await this.storage.setAlarm(Math.max(Date.now()+1000,next));
 }
}
