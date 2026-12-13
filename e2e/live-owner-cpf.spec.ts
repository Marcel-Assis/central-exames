import {test,expect} from '@playwright/test';
test('verified owner enters with CPF and personal password without email',async({page})=>{
 const clinic='00000000-0000-4000-8000-000000000001';
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:false,ownerEnabled:true,ownerCpfEnabled:true}}));
 await page.route('**/api/owner/login',async r=>{expect(r.request().postDataJSON()).toEqual({cpf:'52998224725',password:'senha pessoal ficticia'});await r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal1',factors:[]}}})});
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();expect(r.request().headers().authorization).toBe('Bearer a.b.c');await r.fulfill({json:{data:d.operation==='ownerContext'?{clinic_name:'Demo',welcome:'',support:'',pets:[]}:[]}})});
 await page.goto('http://127.0.0.1:4174/');await page.getByRole('button',{name:'Tutor (teste)'}).click();await expect(page.getByLabel('E-mail')).toHaveCount(0);await page.getByLabel('CPF',{exact:true}).fill('52998224725');await page.getByLabel('Senha',{exact:true}).fill('senha pessoal ficticia');await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('heading',{name:'Meus exames'})).toBeVisible();
});