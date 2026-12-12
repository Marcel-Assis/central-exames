// Server-only, never imported by src/ or bundled into the offline demo.
import {createHmac,createCipheriv,randomBytes} from 'node:crypto';
export function normalizeCpf(value){
 if(typeof value!=='string'||!/^[\d.\-\s]+$/.test(value))throw Error('CPF inválido');
 const cpf=value.replace(/\D/g,'');
 if(cpf.length!==11||/^(\d)\1{10}$/.test(cpf))throw Error('CPF inválido');
 for(const length of [9,10]){
  let sum=0;for(let i=0;i<length;i++)sum+=Number(cpf[i])*(length+1-i);
  if(((sum*10)%11)%10!==Number(cpf[length]))throw Error('CPF inválido');
 }
 return cpf;
}
export function protectCpf(value,clinicId,lookupKey,encryptionKey,keyVersion=1){
 const cpf=normalizeCpf(value);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clinicId)||!Buffer.isBuffer(lookupKey)||lookupKey.length!==32||!Buffer.isBuffer(encryptionKey)||encryptionKey.length!==32||lookupKey.equals(encryptionKey)||!Number.isSafeInteger(keyVersion)||keyVersion<1)throw Error('Configuração criptográfica inválida');
 const context='central-exames:cpf:'+clinicId.toLowerCase();
 const lookup=createHmac('sha256',lookupKey).update(context+':'+cpf).digest();
 const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey,nonce);
 cipher.setAAD(Buffer.from(context+':'+keyVersion));
 const encrypted=Buffer.concat([cipher.update(cpf,'utf8'),cipher.final()]);
 return {lookup,ciphertext:Buffer.concat([nonce,cipher.getAuthTag(),encrypted]),last2:cpf.slice(-2),keyVersion};
}
