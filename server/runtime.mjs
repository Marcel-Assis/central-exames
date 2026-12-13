// Composes the production boundary; intentionally no auto-start or insecure defaults.
import {createAuthVerifier,createDbAdapter,createGateway} from './gateway.mjs';
import {createStorage} from './storage.mjs';
import {createReportUploader} from './report-upload.mjs';
import {createPendingAccountAdmin,createOwnerProvisioner} from './owner-provision.mjs';
import {createResumableRoutes} from './resumable-reports.mjs';
import {createSyncRoutes} from './clinic-sync.mjs';
import {createPasswordAdmin,createPasswordConfirmation} from './owner-activation.mjs';
import {createReportRoutes} from './report-routes.mjs';
const key=s=>{if(typeof s!=='string'||!/^[0-9a-f]{64}$/i.test(s))throw Error('Chave de CPF ausente');return Buffer.from(s,'hex')};
export function createRuntime({env,pool,scan,fetcher=fetch,changeBus=null}){
 if(env.EXAMES_LIVE_ENABLED!=='true'||typeof pool?.connect!=='function'||typeof scan!=='function')throw Error('Ambiente não habilitado');
 const lookupKey=key(env.EXAMES_CPF_LOOKUP_KEY),encryptionKey=key(env.EXAMES_CPF_ENCRYPTION_KEY);
 const verify=createAuthVerifier({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY,fetcher}),run=createDbAdapter(pool);
 const proofKey=env.EXAMES_OWNER_PROOF_HOMOLOGATION==='true'?key(env.EXAMES_OWNER_PROOF_KEY):null;
 if(proofKey&&(proofKey.equals(lookupKey)||proofKey.equals(encryptionKey)))throw Error('Chaves devem ser independentes');
 const provisionOwner=env.EXAMES_OWNER_AUTO_PROVISION_HOMOLOGATION==='true'&&env.EXAMES_HOMOLOGATION==='true'?createOwnerProvisioner({run,createPending:createPendingAccountAdmin({url:env.SUPABASE_URL,adminJwt:env.SUPABASE_AUTH_ADMIN_JWT,fetcher})}):null;
 const offlineKey=env.EXAMES_OFFLINE_HOMOLOGATION==='true'?key(env.EXAMES_OFFLINE_KEY):null;
 if(offlineKey&&[lookupKey,encryptionKey,proofKey].filter(Boolean).some(k=>offlineKey.equals(k)))throw Error('Chaves devem ser independentes');
 const changeOwnerPassword=env.EXAMES_HOMOLOGATION==='true'&&env.EXAMES_OWNER_HOMOLOGATION==='true'&&env.EXAMES_OWNER_CPF_HOMOLOGATION==='true'&&env.EXAMES_OWNER_ACTIVATION_HOMOLOGATION==='true'?createPasswordAdmin({url:env.SUPABASE_URL,adminJwt:env.SUPABASE_AUTH_ADMIN_JWT,fetcher}):null;
 const confirmOwnerPassword=changeOwnerPassword?createPasswordConfirmation({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY,verify,fetcher}):null;
 const api=createGateway({verify,run,lookupKey,encryptionKey,proofKey,changeOwnerPassword,confirmOwnerPassword,provisionOwner,offlineKey});
 const reportsEnabled=env.EXAMES_REPORTS_ENABLED==='true';
 if(reportsEnabled&&!env.EXAMES_PDF_TEMP_DIR)throw Error('Diretório temporário de laudos obrigatório');
 const storage=reportsEnabled?createStorage({url:env.SUPABASE_URL,serviceRoleJwt:env.SUPABASE_STORAGE_SERVICE_ROLE_JWT,fetcher}):null;
 const upload=reportsEnabled?createReportUploader({run,storage,scan,optimize:env.EXAMES_PDF_OPTIMIZE==='true'}):null;
 const reports=createReportRoutes({verify,run,upload,storage,enabled:reportsEnabled,tempRoot:env.EXAMES_PDF_TEMP_DIR});
 const resumeEnabled=env.EXAMES_RESUMABLE_HOMOLOGATION==='true'&&env.EXAMES_REPORTS_ENABLED==='true'&&env.EXAMES_HOMOLOGATION==='true';
 const resumeKey=resumeEnabled?key(env.EXAMES_RESUMABLE_KEY):null;
 if(resumeKey&&[lookupKey,encryptionKey,proofKey,offlineKey].filter(Boolean).some(k=>resumeKey.equals(k)))throw Error('Chaves devem ser independentes');
 const resume=createResumableRoutes({verify,run,upload,enabled:resumeEnabled,root:env.EXAMES_RESUMABLE_DIR,key:resumeKey});
 const sync=createSyncRoutes({verify,run,bus:changeBus,enabled:env.EXAMES_SYNC_HOMOLOGATION==='true'&&env.EXAMES_HOMOLOGATION==='true'});
 const handler=req=>{const path=new URL(req.url).pathname;return path==='/api/exams'?api(req):path==='/api/sync/wait'?sync(req):path.startsWith('/api/reports/resumable/')?resume(req):path.startsWith('/api/reports/')?reports(req):Promise.resolve(new Response(null,{status:404,headers:{'Cache-Control':'no-store'}}))};
 handler.cleanup=resume.cleanup;
 return handler;
}
