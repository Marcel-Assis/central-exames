// Local homologation guard; no network, no logging of secret values.
import {lstat} from 'node:fs/promises';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const flags=['EXAMES_LIVE_ENABLED','EXAMES_REPORTS_ENABLED','EXAMES_OWNER_HOMOLOGATION','EXAMES_OWNER_CPF_HOMOLOGATION','EXAMES_OWNER_ACTIVATION_HOMOLOGATION','EXAMES_OWNER_AUTO_PROVISION_HOMOLOGATION','EXAMES_OWNER_PROOF_HOMOLOGATION','EXAMES_PDF_OPTIMIZE','EXAMES_OFFLINE_HOMOLOGATION','EXAMES_RESUMABLE_HOMOLOGATION','EXAMES_SYNC_HOMOLOGATION'];
const enabled=(e,k)=>e[k]==='true';
const invalid=()=>{throw Error('Configuração de homologação inconsistente')};
export async function checkLocalConfig(path){
 const s=await lstat(path);
 if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)!==0||(process.getuid&&s.uid!==process.getuid()))invalid();
}
export function validateHomologation(e){
 if(e.EXAMES_HOMOLOGATION!=='true'||e.SUPABASE_URL!=='https://yowtiubkjsrnihmyblgl.supabase.co'||!uuid.test(e.EXAMES_CLINIC_ID||'')||!e.SUPABASE_PUBLISHABLE_KEY||!e.EXAMES_DB_CA_FILE||!e.EXAMES_DB_PASSWORD)invalid();
 for(const k of flags)if(e[k]!==undefined&&!['true','false'].includes(e[k]))invalid();
 if(enabled(e,'EXAMES_OWNER_PROOF_HOMOLOGATION'))invalid(); // retired code-based workflow
 const requireFlags=(flag,...dependencies)=>{if(enabled(e,flag)&&dependencies.some(k=>!enabled(e,k)))invalid()};
 requireFlags('EXAMES_OWNER_CPF_HOMOLOGATION','EXAMES_OWNER_HOMOLOGATION');
 requireFlags('EXAMES_OWNER_ACTIVATION_HOMOLOGATION','EXAMES_OWNER_HOMOLOGATION','EXAMES_OWNER_CPF_HOMOLOGATION');
 requireFlags('EXAMES_RESUMABLE_HOMOLOGATION','EXAMES_REPORTS_ENABLED');
 requireFlags('EXAMES_PDF_OPTIMIZE','EXAMES_REPORTS_ENABLED');
 if(enabled(e,'EXAMES_REPORTS_ENABLED')&&(!e.SUPABASE_STORAGE_SERVICE_ROLE_JWT||!e.EXAMES_PDF_TEMP_DIR))invalid();
 if(enabled(e,'EXAMES_RESUMABLE_HOMOLOGATION')&&(!e.EXAMES_RESUMABLE_DIR||e.EXAMES_RESUMABLE_DIR===e.EXAMES_PDF_TEMP_DIR))invalid();
 if((enabled(e,'EXAMES_OWNER_AUTO_PROVISION_HOMOLOGATION')||enabled(e,'EXAMES_OWNER_ACTIVATION_HOMOLOGATION'))&&!e.SUPABASE_AUTH_ADMIN_JWT)invalid();
 const keys=['EXAMES_CPF_LOOKUP_KEY','EXAMES_CPF_ENCRYPTION_KEY',...(enabled(e,'EXAMES_OFFLINE_HOMOLOGATION')?['EXAMES_OFFLINE_KEY']:[]),...(enabled(e,'EXAMES_RESUMABLE_HOMOLOGATION')?['EXAMES_RESUMABLE_KEY']:[])].map(k=>e[k]?.toLowerCase());
 if(keys.some(k=>!k||! /^[0-9a-f]{64}$/.test(k))||new Set(keys).size!==keys.length)invalid();
 return {reports:enabled(e,'EXAMES_REPORTS_ENABLED'),owner:enabled(e,'EXAMES_OWNER_HOMOLOGATION'),offline:enabled(e,'EXAMES_OFFLINE_HOMOLOGATION'),sync:enabled(e,'EXAMES_SYNC_HOMOLOGATION')};
}
