import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',prof='00000000-0000-4000-8000-000000000002',exam='00000000-0000-4000-8000-000000000003',report='00000000-0000-4000-8000-000000000004';
test('connected management: changes use current version, conflict refreshes, withdrawal confirmed',async({page})=>{
 let row:any={id:exam,protocol:'EX-TEST',pet_name:'Thor',tutor_name:'Tutor demo',cpf_last2:'25',exam_name:'Hemograma',stage:'processing',requested_on:'2026-01-01',performed_on:'2026-01-01',original_due_date:'2026-01-02',due_date:'2026-01-02',version:1,responsible:'Dra. Demo',report_id:null};let writes=0,withdraws=0;
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:true}}));
 await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'d.e.f',aal:'aal2',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();let data:any;
 if(d.operation==='context')data={clinic:{id:clinic,name:'Demo',timezone:'America/Sao_Paulo'},staff:{name:'Recepção',role:'desk',permissions:['manage','correct']},types:[],professionals:[{id:prof,name:'Dra. Demo'}],laboratories:[]};
 else if(d.operation==='staff')data=[row];
 else if(d.operation==='change'){writes++;expect(d.data.examId).toBe(exam);if(writes===1){expect(d.data.version).toBe(1);expect(d.data.command).toEqual({kind:'stage',reason:'Conferência',stage:'review'});row={...row,stage:'review',version:2};data={ok:true}}else{expect(d.data.version).toBe(2);row={...row,stage:'published',version:3,report_id:report};await r.fulfill({status:409,json:{error:'conflict'}});return}}
 else throw Error('unexpected');
 await r.fulfill({json:{data}});
 });
 await page.route('**/api/reports/withdraw',async r=>{withdraws++;expect(r.request().headers()['x-exam-version']).toBe('3');expect(decodeURIComponent(r.request().headers()['x-reason'])).toBe('Correção');row={...row,stage:'review',report_id:null,version:4};await r.fulfill({json:{data:{ok:true}}})});
 await page.goto('http://127.0.0.1:4174/');await page.getByLabel('E-mail').fill('staff@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('fake');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.locator('.live-record')).toContainText('Atrasado');await page.getByRole('button',{name:'Detalhes',exact:true}).click();
 const dialog=page.getByRole('dialog');await dialog.getByLabel('Operação').selectOption('stage');await dialog.getByLabel('Motivo').fill('Conferência');await dialog.getByRole('button',{name:'Salvar alteração'}).click();await expect(page.locator('.live-record')).toContainText('Em revisão');await expect(page.locator('.live-record')).toContainText('Atrasado');
 await page.getByRole('button',{name:'Detalhes',exact:true}).click();await dialog.getByLabel('Operação').selectOption('reschedule');await dialog.getByLabel('Novo prazo').fill('2026-12-31');await dialog.getByLabel('Motivo').fill('Ajuste');await dialog.getByRole('button',{name:'Salvar alteração'}).click();await expect(dialog.getByRole('alert')).toBeVisible();await dialog.getByRole('button',{name:'Fechar e atualizar fila'}).click();await expect(page.locator('.live-record')).toContainText('Disponível');
 await page.getByRole('button',{name:'Detalhes',exact:true}).click();await dialog.getByLabel('Operação').selectOption('withdraw');await dialog.getByLabel('Motivo').fill('Correção');await expect(dialog.getByRole('button',{name:'Salvar alteração'})).toBeDisabled();await dialog.getByLabel('Confirmo esta operação.').check();await dialog.getByRole('button',{name:'Salvar alteração'}).click();await expect(page.locator('.live-record')).toContainText('Em revisão');expect(withdraws).toBe(1);expect(writes).toBe(2);
});
