// Run only in the protected local homologation environment. Never print secrets.
import {createRequire} from 'node:module';
import {databaseOptions,checkDatabase} from '../server/db-config.mjs';
let pool;
try{
 if(process.env.EXAMES_HOMOLOGATION!=='true'||process.getuid?.()===0)throw Error('Ambiente inválido');
 const {Pool}=createRequire(import.meta.url)(process.env.EXAMES_PG_MODULE||'pg');
 pool=new Pool(await databaseOptions(process.env));
 pool.on('error',()=>console.error('Conexão ociosa indisponível'));
 await checkDatabase(pool);
 console.log('Pré-verificação: conexão TLS e papéis do banco aprovados. Auth, Storage e operação clínica não testados.');
}catch{console.error('Pré-verificação bloqueada. Confira configuração local, certificado, papel, credenciais e migrações.');process.exitCode=1}
finally{if(pool)await pool.end().catch(()=>{process.exitCode=1})}
