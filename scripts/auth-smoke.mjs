// Opt-in test of a pre-provisioned synthetic Auth account. No password writes or clinical data.
import {createPasswordConfirmation} from '../server/owner-activation.mjs';
import {createAuthVerifier} from '../server/gateway.mjs';
const e=process.env;
try{
 if(e.EXAMES_HOMOLOGATION!=='true'||e.EXAMES_AUTH_SMOKE_SYNTHETIC!=='true'||e.SUPABASE_URL!=='https://yowtiubkjsrnihmyblgl.supabase.co'||process.getuid?.()===0)throw Error('Ambiente inválido');
 const id=e.EXAMES_AUTH_SMOKE_USER_ID,alias=e.EXAMES_AUTH_SMOKE_ALIAS,password=e.EXAMES_AUTH_SMOKE_PASSWORD;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id||'')||!/^tutor-[0-9a-f-]{36}@central-exames\.invalid$/.test(alias||'')||typeof password!=='string'||password.length<12||password.length>128)throw Error('Fixture inválida');
 const options={url:e.SUPABASE_URL,publishableKey:e.SUPABASE_PUBLISHABLE_KEY};
 const confirm=createPasswordConfirmation({...options,verify:createAuthVerifier(options)});
 if(await confirm(id,alias,password)!==true)throw Error('Credencial não confirmada');
 console.log('Auth smoke: senha, identidade assinada e encerramento da sessão temporária confirmados.');
 console.log('Não valida MFA de equipe, provisionamento, alteração de senha, CPF ou autorização clínica.');
}catch{console.error('Auth smoke não aprovado. Confira fixture sintética, configuração local e provedor.');process.exitCode=1}
