// Generate a fresh disposable build folder from checked-in source only. No credentials copied.
import {mkdir,cp,readFile,writeFile,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const root=resolve(import.meta.dirname,'..'),dest=join(root,'.edge-build');
try{await lstat(dest);throw Error('Diretório de build já existe; remova apenas a cópia descartável antes de gerar outra.')}catch(e){if(e.code!=='ENOENT')throw e}
await mkdir(dest,{mode:0o700});
for(const dir of ['src','live'])await cp(join(root,dir),join(dest,dir),{recursive:true,filter:p=>!/(^|[\\/])(?:\.env[^\\/]*|node_modules|\.git)(?:[\\/]|$)/.test(p)});
for(const [dir,files] of Object.entries({server:['gateway.mjs','cpf.mjs','owner-first-access.mjs','staff-auth.mjs','owner-login.mjs','owner-provision.mjs','owner-activation.mjs'],worker:['index.mjs','core.mjs','db.mjs','owner-limiter.mjs']})){
 await mkdir(join(dest,dir));for(const file of files)await cp(join(root,dir,file),join(dest,dir,file));
}
const html=await readFile(join(root,'live/index.html'),'utf8');
if(!html.includes('src="/main.tsx"'))throw Error('Entrada inesperada');
await writeFile(join(dest,'index.html'),html.replace('src="/main.tsx"','src="/live/main.tsx"'));
for(const [from,to] of [['package.json','package.json'],['cloudflare.config.ts','cloudflare.config.ts'],['vite.config.ts','vite.config.ts']])await cp(join(root,'deploy/edge',from),join(dest,to));
console.log('Cópia de build criada sem credenciais. Deploy desabilitado.');
