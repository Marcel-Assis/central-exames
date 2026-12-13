import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',type='00000000-0000-4000-8000-000000000002';
test('catalog admin saves with revision and refreshed context',async({page})=>{
 let revision=1,types:any[]=[],writes=0;
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:false}}));
 await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal2',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();let data:any;
 if(d.operation==='context')data={clinic:{id:clinic,name:'Demo',timezone:'America/Sao_Paulo'},staff:{name:'Admin demo',role:'admin',permissions:['catalog']},types,professionals:[],laboratories:[]};
 else if(d.operation==='queue')data={rows:[],total:0,counts:{}};
 else if(d.operation==='catalog')data={revision,types,professionals:[],laboratories:[],rules:[],calendar:[]};
 else if(d.operation==='catalogSave'){expect(d.data.revision).toBe(revision);expect(d.data.command).toMatchObject({kind:'type',name:'Hemograma teste',days:2,business_days:true,active:true});revision++;writes++;types=[{id:type,name:'Hemograma teste',days:2,business_days:true,active:true}];data={revision}}
 else throw Error('unexpected');
 await r.fulfill({json:{data}});
 });
 await page.goto('http://127.0.0.1:4174/');await page.getByLabel('E-mail').fill('admin@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('synthetic');await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByRole('button',{name:'Catálogo',exact:true}).click();
 const d=page.getByRole('dialog',{name:'Configuração do catálogo'});await d.getByLabel('Nome',{exact:true}).fill('Hemograma teste');await d.getByLabel('Prazo em dias').fill('2');await d.getByLabel('Contar dias úteis').check();await d.getByRole('button',{name:'Salvar configuração'}).click();await expect(d.getByRole('button',{name:'Editar Hemograma teste'})).toBeVisible();expect(writes).toBe(1);
});
