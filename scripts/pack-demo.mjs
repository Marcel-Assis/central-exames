import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve('dist'),out=resolve('demo');
const source=await readFile(resolve(root,'index.html'),'utf8');
async function asset(url){
 if(!/^\/?assets\/[a-zA-Z0-9_.-]+$/.test(url))throw Error('Recurso inesperado: '+url);
 const path=resolve(root,url.replace(/^\//,'')),rel=relative(root,path);
 if(rel.startsWith('..')||isAbsolute(rel))throw Error('Recurso fora de dist');
 return readFile(path,'utf8');
}
const scripts=[...source.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi)];
const styles=[...source.matchAll(/<link\b(?=[^>]*\brel="stylesheet")(?=[^>]*\bhref="([^"]+)")[^>]*>/gi)];
if(scripts.length!==1||styles.length!==1)throw Error('Esperado um bundle JS e uma folha CSS; revise o empacotamento.');
let html=source;
for(const match of scripts){
 const code=await asset(match[1]);
 html=html.replace(match[0],()=>'<script type="module">\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>');
}
for(const match of styles){
 const code=await asset(match[1]);
 html=html.replace(match[0],()=>'<style>\n'+code.replace(/<\/style/gi,'<\\/style')+'\n</style>');
}
if(/<link\b[^>]*rel="modulepreload"/i.test(html)||/<script\b[^>]*\bsrc=/i.test(html)||/<link\b[^>]*rel="stylesheet"/i.test(html))throw Error('Há recursos externos não empacotados.');
// Only this offline artifact gets this CSP. No requests or form submission to external services.
html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">');
await mkdir(out,{recursive:true});
await writeFile(resolve(out,'Central-de-Exames.html'),html);
const hash=createHash('sha256').update(html).digest('hex');
await writeFile(resolve(out,'SHA256.txt'),hash+'  Central-de-Exames.html\n');
await writeFile(resolve(out,'LEIA-ME.txt'),[
 'CENTRAL DE EXAMES — DEMONSTRAÇÃO LOCAL',
 'Extraia o ZIP e abra Central-de-Exames.html no Chrome ou Edge.',
 'Não exige instalação de Node.js, servidor, conta externa ou conexão para as funções locais.',
 'Use apenas nomes, CPFs, senhas e PDFs fictícios fornecidos pela demonstração.',
 'Alterne Médico, Recepção, Tutor e Administração na barra superior.',
 'No primeiro acesso fictício, use a conta de exemplo e defina uma senha iniciada por demo- (ex.: demo-teste123).',
 'Os perfis compartilham dados somente na aba aberta; recarregar ou fechar perde os registros.',
 'Não envie este arquivo a tutores, não use na operação clínica. Não há autenticação real, banco, sincronização, backup ou segurança de servidor.',
 'O compartilhamento nativo depende do navegador; use download quando indisponível.',
 'Validação automatizada em Chromium; Safari, Firefox e dispositivos físicos ainda precisam de teste.'
].join('\n')+'\n');
console.log('Demo HTML: '+Buffer.byteLength(html)+' bytes; SHA256 '+hash);
