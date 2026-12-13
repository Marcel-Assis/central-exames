import {checkLocalConfig,validateHomologation} from '../server/homologation-config.mjs';
import {databaseOptions} from '../server/db-config.mjs';
try{
 if(process.getuid?.()===0)throw Error('Não executar como root');
 await checkLocalConfig('.env.exames.local');validateHomologation(process.env);await databaseOptions(process.env);
 console.log('Configuração local consistente. Não comprova conexão, autorização, Auth, Storage ou segurança do volume.');
}catch{console.error('Configuração bloqueada. Confira docs/implantacao.md e permissões do arquivo local.');process.exitCode=1}
