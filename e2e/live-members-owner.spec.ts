import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',admin='00000000-0000-4000-8000-000000000002',target='00000000-0000-4000-8000-000000000003',pet='00000000-0000-4000-8000-000000000004',exam='00000000-0000-4000-8000-000000000005',report='00000000-0000-4000-8000-000000000006';
test('admin links existing account with explicit permissions',async({page})=>{
 let writes=0,revision=1,members:any[]=[{id:admin,display_name:'Admin demo',role:'admin',active:true,permissions:['admin'],professional_id:null}];
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:false}}));
 await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal2',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();let data:any;
 if(d.operation==='context')data={clinic:{id:clinic,name:'Demo',timezone:'America/Sao_Paulo'},staff:{name:'Admin demo',role:'admin',permissions:['admin']},types:[],professionals:[],laboratories:[]};
 else if(d.operation==='queue')data={rows:[],total:0,counts:{}};
 else if(d.operation==='members')data={revision,self:admin,members,professionals:[]};
 else if(d.operation==='memberSave'){expect(d.data.revision).toBe(revision);expect(d.data.command).toEqual({id:target,name:'Recepção demo',role:'desk',active:true,professional_id:null,permissions:['register']});revision++;writes++;members=[...members,{id:target,display_name:'Recepção demo',role:'desk',active:true,professional_id:null,permissions:['register']}];data={revision}}
 else throw Error('unexpected');
 await r.fulfill({json:{data}});
 });
 await page.goto('http://127.0.0.1:4174/');await page.getByLabel('E-mail').fill('admin@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('synthetic');await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByRole('button',{name:'Funcionários',exact:true}).click();const d=page.getByRole('dialog',{name:'Funcionários e permissões'});
 await expect(d.getByText('Sua conta',{exact:true})).toBeVisible();await expect(d.getByRole('button',{name:'Editar Admin demo'})).toHaveCount(0);
 await d.getByLabel('ID da conta Auth').fill(target);await d.getByLabel('Nome do funcionário').fill('Recepção demo');await d.getByLabel('Registrar exames',{exact:true}).check();await d.getByRole('button',{name:'Salvar funcionário'}).click();await expect(d.getByRole('button',{name:'Editar Recepção demo'})).toBeVisible();expect(writes).toBe(1);
});
test('verified tutor portal reads only owner projection and private download',async({page})=>{
 let reads=0;
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:true,ownerEnabled:true}}));
 await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal1',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();expect(r.request().headers().authorization).toBe('Bearer a.b.c');let data:any;
 if(d.operation==='ownerContext')data={clinic_name:'Demo',welcome:'Bem-vindo',support:'Recepção',pets:[{id:pet,name:'Thor'}]};
 else if(d.operation==='owner'){if(d.data.petId)expect(d.data.petId).toBe(pet);data=[{id:exam,protocol:'EX-DEMO',pet_name:'Thor',exam_name:'Hemograma',stage:'published',due_date:'2026-12-13',requested_on:'2026-12-12',report_id:report,report_version:1,report_available:true}]}
 else throw Error('unexpected owner operation');
 await r.fulfill({json:{data}});
 });
 await page.route('**/api/reports/read',async r=>{reads++;expect(r.request().headers()['x-preview']).toBe('false');expect(r.request().headers()['x-report-id']).toBe(report);await r.fulfill({contentType:'application/pdf',body:'%PDF-1.4\n%%EOF'})});
 await page.goto('http://127.0.0.1:4174/');await page.getByRole('button',{name:'Tutor (teste)'}).click();await page.getByLabel('E-mail').fill('tutor@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('synthetic');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('heading',{name:'Meus exames'})).toBeVisible();await expect(page.getByText('Thor · Hemograma')).toBeVisible();await page.getByRole('combobox',{name:'Paciente',exact:true}).selectOption(pet);await expect(page.getByText('Thor · Hemograma')).toBeVisible();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Baixar laudo'}).click();expect((await download).suggestedFilename()).toBe('Laudo-EX-DEMO.pdf');expect(reads).toBe(1);await expect(page.getByRole('button',{name:'+ Novo exame'})).toHaveCount(0);await page.getByRole('button',{name:'Sair',exact:true}).click();await expect(page.getByRole('heading',{name:'Entrar'})).toBeVisible();expect(await page.evaluate(()=>localStorage.length)).toBe(0);
});
