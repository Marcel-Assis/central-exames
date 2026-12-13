// Private workspace for temporary cleartext PDF processing. A private
// directory does not imply encrypted-at-rest storage: deployment must provide it.
import {lstat,statfs,mkdtemp} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
export async function checkPrivateRoot(root){
 if(typeof root!=='string'||!isAbsolute(root))throw Error('Diretório privado obrigatório');
 const s=await lstat(root);
 if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||(process.getuid&&s.uid!==process.getuid()))throw Error('Diretório temporário não protegido');
 return root;
}
export async function checkSpace(root,bytes=0){
 if(!Number.isSafeInteger(bytes)||bytes<0)throw Error('Reserva inválida');
 const s=await statfs(root,{bigint:true});
 if(s.bavail*s.bsize<BigInt(bytes)+64n*1024n*1024n)throw Object.assign(Error('Espaço temporário insuficiente'),{status:507});
}
export async function createPdfWorkspace(root){
 await checkPrivateRoot(root);await checkSpace(root);
 return mkdtemp(join(root,'exames-upload-'));
}
