// Run on trusted local machine; never display or transmit generated values.
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const path='.env.exames.local';
const content=[
 '# Homologação — não versionar; não usar dados clínicos.',
 'EXAMES_CLINIC_ID=','EXAMES_HOMOLOGATION=true','EXAMES_LIVE_ENABLED=false','EXAMES_REPORTS_ENABLED=false','EXAMES_OWNER_HOMOLOGATION=false','EXAMES_OWNER_CPF_HOMOLOGATION=false','EXAMES_OWNER_ACTIVATION_HOMOLOGATION=false','EXAMES_OWNER_PROOF_HOMOLOGATION=false','EXAMES_OWNER_AUTO_PROVISION_HOMOLOGATION=false','EXAMES_PDF_OPTIMIZE=false','EXAMES_OFFLINE_HOMOLOGATION=false','EXAMES_RESUMABLE_HOMOLOGATION=false','EXAMES_SYNC_HOMOLOGATION=false','EXAMES_RESUMABLE_DIR=','EXAMES_PDF_TEMP_DIR=',
 'SUPABASE_URL=https://yowtiubkjsrnihmyblgl.supabase.co','SUPABASE_PUBLISHABLE_KEY=','SUPABASE_STORAGE_SERVICE_ROLE_JWT=','SUPABASE_AUTH_ADMIN_JWT=',
 'EXAMES_DB_HOST=','EXAMES_DB_USER=','EXAMES_DB_PASSWORD=','EXAMES_DB_CA_FILE=',
 'EXAMES_CPF_LOOKUP_KEY='+randomBytes(32).toString('hex'),'EXAMES_CPF_ENCRYPTION_KEY='+randomBytes(32).toString('hex'),
 'EXAMES_OWNER_PROOF_KEY='+randomBytes(32).toString('hex'),'EXAMES_OFFLINE_KEY='+randomBytes(32).toString('hex'),'EXAMES_RESUMABLE_KEY='+randomBytes(32).toString('hex'),'EXAMES_PG_MODULE=/usr/share/nodejs/pg','EXAMES_PORT=8787','EXAMES_AUTH_SMOKE_SYNTHETIC=false','EXAMES_AUTH_SMOKE_USER_ID=','EXAMES_AUTH_SMOKE_ALIAS=','EXAMES_AUTH_SMOKE_PASSWORD=','EXAMES_STORAGE_SMOKE_SYNTHETIC=false','EXAMES_SYNC_SMOKE_SYNTHETIC=false'
].join('\n')+'\n';
try{await writeFile(path,content,{flag:'wx',mode:0o600});console.log('Arquivo local de configuração criado. Não compartilhe seu conteúdo.')}catch{console.error('Configuração não criada; arquivo existente ou acesso indisponível.');process.exitCode=1}
