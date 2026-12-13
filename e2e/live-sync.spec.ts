import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',exam='00000000-0000-4000-8000-000000000002',epoch='00000000-0000-4000-8000-000000000003';
test('clinic notification refreshes queue without overwriting open form',async({page})=>{
 let revision=0,reads=0,stage='processing',denied=false;
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:false,syncEnabled:true}}));
 await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal2',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();let data:any;
 if(d.operation==='context')data={clinic:{id:clinic,name:'Demo',timezone:'America/Sao_Paulo'},staff:{name:'Recepção',role:'desk',permissions:['manage']},types:[],professionals:[],laboratories:[]};
 else if(d.operation==='queue'){reads++;data={rows:[{id:exam,protocol:'EX-DEMO',pet_name:'Thor',tutor_name:'Tutor fictício',cpf_last2:'25',exam_name:'Hemograma',stage,requested_on:'2026-12-12',performed_on:'2026-12-12',original_due_date:'2026-12-15',due_date:'2026-12-15',version:revision+1,responsible:'Doctor'}],total:1,counts:{}}}
 else throw Error('unexpected');
 await r.fulfill({json:{data}});
 });
 await page.route('**/api/sync/wait',async r=>{const cursor=r.request().headers()['x-sync-cursor']||'';expect(r.request().headers()['x-clinic-id']).toBe(clinic);if(cursor===epoch+':'+revision&&!denied)await new Promise(ok=>setTimeout(ok,250));if(denied){await r.fulfill({status:403,json:{error:'revoked'}});return}await r.fulfill({json:{data:{cursor:epoch+':'+revision,healthy:true,catalog:'1',staff:'1',day:'2026-12-13'}}})});
 await page.goto('http://127.0.0.1:4174/');await page.getByLabel('E-mail').fill('staff@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('synthetic');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByText(/Sincronização conectada/)).toBeVisible();await expect(page.locator('.live-record')).toContainText('Em processamento');await expect.poll(()=>reads).toBeGreaterThanOrEqual(2);
 await page.getByRole('button',{name:'Detalhes',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('combobox',{name:'Operação',exact:true}).selectOption('stage');await dialog.getByLabel('Motivo').fill('Não sobrescrever');const before=reads;stage='review';revision++;
 await page.waitForTimeout(1800);expect(reads).toBe(before);await expect(dialog.getByLabel('Motivo')).toHaveValue('Não sobrescrever');
 await dialog.getByRole('button',{name:'Fechar'}).click();await expect(page.locator('.live-record')).toContainText('Em revisão');denied=true;await expect(page.getByRole('heading',{name:'Entrar'})).toBeVisible();
});
