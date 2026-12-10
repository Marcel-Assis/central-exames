import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,validCpf,search,deadline,urgency} from '../prototype/core.mjs';
test('CPF válido e inválido',()=>{assert.equal(validCpf('529.982.247-25'),true);assert.equal(validCpf('11111111111'),false);assert.equal(validCpf('52998224724'),false)});
test('normalização e busca cruzada',()=>{assert.equal(normalize('  Ána   SILVA '),'ana silva');assert.equal(search([{tutor:'Ana',pet:'Thor'},{tutor:'Ana',pet:'Mel'},{tutor:'João',pet:'Thor'}],'ana','thor','').length,1)});
test('prazos',()=>{assert.equal(deadline('2026-12-11',2,true),'2026-12-15');assert.equal(deadline('2026-12-11',2),'2026-12-13')});
test('atraso e publicação',()=>{assert.equal(urgency({status:'published',due:'2020-01-01'},'2026-12-10'),'published');assert.equal(urgency({status:'pending',due:'2026-12-09'},'2026-12-10'),'late')});
