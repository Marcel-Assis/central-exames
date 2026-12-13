// Explicitly launched local homologation server; no automatic production deployment.
import {createRequire} from 'node:module';
import {validateHomologation,checkLocalConfig} from './homologation-config.mjs';
import {databaseOptions,checkDatabase} from './db-config.mjs';
import {createScanner,checkScanner} from './scanner.mjs';
import {createHttpBridge} from './http-bridge.mjs';
import {createRuntime} from './runtime.mjs';
import {createStaffAuth} from './staff-auth.mjs';
import {createOwnerLogin,createOwnerLoginResolver} from './owner-login.mjs';
import {createAuthVerifier,createDbAdapter} from './gateway.mjs';
import {createLiveStatic} from './live-static.mjs';
import {createChangeBus,startPgListener} from './clinic-sync.mjs';
import {checkPrivateRoot,checkSpace} from './private-spool.mjs';
import {qpdf} from './pdf-optimizer.mjs';
let pool,server,stopListener,cleanupTimer;
async function main(){
 const env=process.env;
 if(env.EXAMES_LIVE_ENABLED!=='true'||env.EXAMES_HOMOLOGATION!=='true'||env.SUPABASE_URL!=='https://yowtiubkjsrnihmyblgl.supabase.co')throw Error('Ambiente de homologação não habilitado');
 if(process.getuid?.()===0)throw Error('Não executar como root');
 await checkLocalConfig('.env.exames.local');validateHomologation(env);
 const port=Number(env.EXAMES_PORT||8787);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Porta inválida');
 const require=createRequire(import.meta.url),{Pool,Client}=require(env.EXAMES_PG_MODULE||'pg');
 const dbOptions=await databaseOptions(env);
 pool=new Pool(dbOptions);pool.on('error',()=>console.error('Conexão ociosa indisponível'));
 await checkDatabase(pool);
 if(env.EXAMES_REPORTS_ENABLED==='true'){await checkPrivateRoot(env.EXAMES_PDF_TEMP_DIR);await checkSpace(env.EXAMES_PDF_TEMP_DIR);await checkScanner();if(env.EXAMES_RESUMABLE_HOMOLOGATION==='true'){await checkPrivateRoot(env.EXAMES_RESUMABLE_DIR);await checkSpace(env.EXAMES_RESUMABLE_DIR);}}
 if(env.EXAMES_PDF_OPTIMIZE==='true')await qpdf(['--version']);
 const changeBus=env.EXAMES_SYNC_HOMOLOGATION==='true'?createChangeBus(env.EXAMES_CLINIC_ID):null;
 if(changeBus)stopListener=startPgListener({makeClient:()=>new Client({...dbOptions,application_name:'central-exames-sync'}),bus:changeBus});
 const handler=createRuntime({env,pool,scan:createScanner(),changeBus});
 await handler.cleanup();cleanupTimer=setInterval(()=>void handler.cleanup().catch(()=>console.error('Limpeza temporária indisponível')),60000);cleanupTimer.unref();
 const authHandler=createStaffAuth({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY,verify:createAuthVerifier({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY})});
 const ownerCpfEnabled=env.EXAMES_OWNER_HOMOLOGATION==='true'&&env.EXAMES_OWNER_CPF_HOMOLOGATION==='true';
 const ownerLoginHandler=ownerCpfEnabled?createOwnerLogin({clinicId:env.EXAMES_CLINIC_ID,lookupKey:Buffer.from(env.EXAMES_CPF_LOOKUP_KEY,'hex'),resolve:createOwnerLoginResolver(pool),url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY,verify:createAuthVerifier({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY}),run:createDbAdapter(pool)}):undefined;
 const ownerActivationEnabled=ownerCpfEnabled&&env.EXAMES_OWNER_ACTIVATION_HOMOLOGATION==='true';
 const staticHandler=createLiveStatic({dir:'live-dist',clinicId:env.EXAMES_CLINIC_ID,reportsEnabled:env.EXAMES_REPORTS_ENABLED==='true',ownerEnabled:env.EXAMES_OWNER_HOMOLOGATION==='true',ownerProofEnabled:ownerActivationEnabled,resumableEnabled:env.EXAMES_RESUMABLE_HOMOLOGATION==='true'&&env.EXAMES_REPORTS_ENABLED==='true',syncEnabled:!!changeBus,ownerCpfEnabled,ownerActivationEnabled});
 server=createHttpBridge(handler,{origin:env.EXAMES_ORIGIN||'http://127.0.0.1:'+port,authHandler,staticHandler,ownerLoginHandler,enforceHost:true});
 await new Promise((ok,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',ok)});
 console.log('Central de Exames — homologação local: http://127.0.0.1:'+port);
 const stop=()=>{clearInterval(cleanupTimer);server.close(()=>Promise.all([pool.end(),stopListener?.()]).finally(()=>process.exit(0)));setTimeout(()=>process.exit(1),10000).unref()};
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
main().catch(async()=>{console.error('Inicialização bloqueada. Confira configuração, dependências, TLS, credenciais e papel do banco.');clearInterval(cleanupTimer);if(stopListener)await stopListener().catch(()=>{});if(pool)await pool.end().catch(()=>{});process.exitCode=1});
