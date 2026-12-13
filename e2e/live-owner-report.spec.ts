import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',pet='00000000-0000-4000-8000-000000000002',exam='00000000-0000-4000-8000-000000000003',report='00000000-0000-4000-8000-000000000004';
test('tutor views and prepares private PDF for native sharing or download',async({page})=>{
 const actions:string[]=[];
 await page.addInitScript(()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false})});
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:true,ownerEnabled:true}}));
 await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal1',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();expect(r.request().headers().authorization).toBe('Bearer a.b.c');const data=d.operation==='ownerContext'?{clinic_name:'Demo',welcome:'',support:'',pets:[{id:pet,name:'Thor'}]}:[{id:exam,protocol:'EX-TEST',pet_name:'Thor',exam_name:'Hemograma',stage:'published',due_date:'2026-12-13',requested_on:'2026-12-12',report_id:report,report_version:2,report_available:true}];await r.fulfill({json:{data}})});
 await page.route('**/api/reports/read',async r=>{expect(r.request().headers()['x-preview']).toBe('false');expect(r.request().headers()['x-report-id']).toBe(report);actions.push(r.request().headers()['x-action']);await r.fulfill({contentType:'application/pdf',body:'%PDF-1.4\n%%EOF'})});
 await page.goto('http://127.0.0.1:4174/');await page.getByRole('button',{name:'Tutor (teste)'}).click();await page.getByLabel('E-mail').fill('tutor@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('synthetic');await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await page.getByRole('button',{name:'Visualizar laudo'}).click();let d=page.getByRole('dialog',{name:'Visualizar laudo'});await expect(d.getByRole('link',{name:'Abrir PDF'})).toHaveAttribute('href',/^blob:/);await d.getByRole('button',{name:'Fechar'}).click();await expect(d).toHaveCount(0);
 await page.getByRole('button',{name:'Compartilhar laudo'}).click();d=page.getByRole('dialog',{name:'Compartilhar laudo'});await expect(d.getByText(/Baixe o PDF e anexe/)).toBeVisible();const download=page.waitForEvent('download');await d.getByRole('link',{name:'Baixar PDF'}).click();expect((await download).suggestedFilename()).toBe('Thor_Hemograma_EX-TEST_v2.pdf');expect(actions).toEqual(['view','share']);
});
