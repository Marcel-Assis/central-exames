import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',prof='00000000-0000-4000-8000-000000000002',type='00000000-0000-4000-8000-000000000003',pet='00000000-0000-4000-8000-000000000004';
test('connected UI: login, MFA, authorized queue and explicit realization',async({page})=>{
 let exams=0,registered:any=null;
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:false}}));
 await page.route('**/api/auth',async r=>{const d=r.request().postDataJSON();if(d.operation==='login'){await r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal1',factors:[{id:prof,name:'Demo'}]}}})}else if(d.operation==='verify'){expect(d.code).toBe('123456');await r.fulfill({json:{data:{accessToken:'d.e.f',aal:'aal2',factors:[]}}})}else await r.fulfill({json:{data:{ok:true}}})});
 await page.route('**/api/exams',async r=>{expect(r.request().headers().authorization).toBe('Bearer d.e.f');const d=r.request().postDataJSON();expect(d.clinicId).toBe(clinic);let data:any;
 if(d.operation==='context')data={clinic:{id:clinic,name:'Clínica fictícia',timezone:'America/Sao_Paulo'},staff:{name:'Recepção demo',role:'desk',permissions:['register']},types:[{id:type,name:'Hemograma'}],professionals:[{id:prof,name:'Dra. Demo'}],laboratories:[]};
 else if(d.operation==='staff'){exams++;data=registered?[{id:pet,protocol:'EX-DEMO',pet_name:'Thor',tutor_name:'Tutor demo',cpf_last2:'25',exam_name:'Hemograma',stage:'requested',due_date:null,version:1,responsible:'Dra. Demo',report_id:null}]:[]}
 else if(d.operation==='lookup')data={found:true,tutor:{name:'Tutor demo'},pets:[{id:pet,name:'Thor'}]};
 else if(d.operation==='register'){registered=d.data;data={ok:true}}else throw Error('unexpected');
 await r.fulfill({json:{data}});
 });
 await page.goto('http://127.0.0.1:4174/');await page.getByLabel('E-mail').fill('staff@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('fake-password');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('heading',{name:'Verificação em duas etapas'})).toBeVisible();expect(exams).toBe(0);
 await page.getByLabel('Código de seis dígitos').fill('123456');await page.getByRole('button',{name:'Verificar e entrar'}).click();await expect(page.getByRole('heading',{name:'Exames',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'+ Novo exame'}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('CPF do tutor').fill('52998224725');await dialog.getByRole('button',{name:'Localizar tutor'}).click();await dialog.getByLabel('Paciente',{exact:true}).selectOption(pet);await dialog.getByRole('button',{name:'Hemograma'}).click();await dialog.getByLabel('Responsável').selectOption('p:'+prof);await expect(dialog.getByRole('button',{name:'Registrar 1 exame(s)'})).toBeDisabled();await dialog.getByLabel('Realização').selectOption('no');await dialog.getByRole('button',{name:'Registrar 1 exame(s)'}).click();await expect(page.getByText('Thor · Hemograma')).toBeVisible();expect(registered.payload.realized).toBe(false);expect(registered.payload.pet_id).toBe(pet);await page.getByRole('button',{name:'Sair',exact:true}).click();await expect(page.getByRole('heading',{name:'Entrar'})).toBeVisible();expect(await page.evaluate(()=>localStorage.length)).toBe(0);
});
