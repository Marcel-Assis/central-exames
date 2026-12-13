import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,symlink,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {verifyBackup} from '../scripts/verify-backup.mjs';
const key='00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-000000000003.pdf';
const bytes=Buffer.from('%PDF-1.4\n%%EOF');
const entry={key,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:String(bytes.length)};
async function fixture(fn){const root=await mkdtemp(join(tmpdir(),'backup-test-'));try{let p=root;for(const dir of ['objects',...key.split('/').slice(0,-1)]){p=join(p,dir);await mkdir(p,{mode:0o700})}const file=join(root,'objects',key);const manifest=reports=>writeFile(join(root,'manifest.json'),JSON.stringify({format:1,reports}),{mode:0o600});await manifest([entry]);await writeFile(file,bytes,{mode:0o600});await fn({root,file,manifest})}finally{await rm(root,{recursive:true,force:true})}}
test('backup verifier confirms exact byte count and SHA256, rejects changed and missing copies',()=>fixture(async({root,file})=>{assert.deepEqual(await verifyBackup(root),{expected:1,verified:1,failed:0});await writeFile(file,Buffer.alloc(bytes.length));assert.equal((await verifyBackup(root)).failed,1);await rm(file);assert.equal((await verifyBackup(root)).failed,1)}));
test('backup verifier rejects traversal, duplicate keys, symlinks and public files',()=>fixture(async({root,file,manifest})=>{await manifest([{...entry,key:'../secret.pdf'}]);await assert.rejects(verifyBackup(root));await manifest([entry,entry]);await assert.rejects(verifyBackup(root));await manifest([entry]);await chmod(file,0o644);assert.equal((await verifyBackup(root)).failed,1);await rm(file);await symlink('/etc/passwd',file);assert.equal((await verifyBackup(root)).failed,1)}));
test('empty manifest does not provide evidence of recovery',()=>fixture(async({root,manifest})=>{await manifest([]);assert.deepEqual(await verifyBackup(root),{expected:0,verified:0,failed:0})}));
