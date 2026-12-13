// Synthetic LISTEN/NOTIFY transport check. No clinical records or Auth users.
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {databaseOptions,checkDatabase} from '../server/db-config.mjs';
import {createChangeBus,startPgListener,channel} from '../server/clinic-sync.mjs';
const e=process.env;let pool,stop,writer,transaction=false;
try{
 if(e.EXAMES_HOMOLOGATION!=='true'||e.EXAMES_SYNC_SMOKE_SYNTHETIC!=='true'||e.SUPABASE_URL!=='https://yowtiubkjsrnihmyblgl.supabase.co'||process.getuid?.()===0)throw Error('Ambiente inválido');
 const {Pool,Client}=createRequire(import.meta.url)(e.EXAMES_PG_MODULE||'pg'),options=await databaseOptions(e);
 pool=new Pool(options);pool.on('error',()=>{});await checkDatabase(pool);
 const clinic=randomUUID(),other=randomUUID(),bus=createChangeBus(clinic);
 const initial=bus.snapshot();stop=startPgListener({makeClient:()=>new Client(options),bus});
 const ready=await bus.wait(initial.cursor,{timeout:10000});if(!ready.healthy)throw Error('Listener indisponível');
 writer=await pool.connect();
 await writer.query('begin');transaction=true;
 await writer.query('select pg_notify($1,$2)',[channel,clinic]);
 await writer.query('rollback');transaction=false;
 if((await bus.wait(ready.cursor,{timeout:500})).cursor!==ready.cursor)throw Error('Rollback notificou');
 await writer.query('select pg_notify($1,$2)',[channel,other]);
 if((await bus.wait(ready.cursor,{timeout:500})).cursor!==ready.cursor)throw Error('Escopo incorreto');
 await writer.query('begin');transaction=true;
 await writer.query('select pg_notify($1,$2)',[channel,clinic]);
 if((await bus.wait(ready.cursor,{timeout:300})).cursor!==ready.cursor)throw Error('Notificação prematura');
 await writer.query('commit');transaction=false;
 const committed=await bus.wait(ready.cursor,{timeout:5000});
 if(!committed.healthy||committed.cursor===ready.cursor)throw Error('Commit sem notificação');
 console.log('Sync smoke: duas conexões TLS, isolamento de clínica, rollback e entrega após commit confirmados.');
 console.log('Não valida gatilho por operação clínica, Auth, interface ou computadores físicos.');
}catch{console.error('Sync smoke não aprovado. Confira conexão de sessão, papéis e provedor.');process.exitCode=1}
finally{if(writer){if(transaction)await writer.query('rollback').catch(()=>{});writer.release(transaction)}if(stop)await stop();if(pool)await pool.end().catch(()=>{process.exitCode=1})}
