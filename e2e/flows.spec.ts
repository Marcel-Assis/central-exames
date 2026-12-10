import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/');});
test('médico registra múltiplos exames; recepção e tutor veem o resultado',async({page})=>{
 await page.getByRole('button',{name:'+ Novo exame'}).click();
 const d=page.getByRole('dialog');
 await d.getByRole('button',{name:'Tutor 1',exact:true}).click();
 await d.getByLabel('Pet',{exact:true}).selectOption('p1');
 await d.getByRole('button',{name:/Ultrassonografia abdominal/}).click();
 await d.getByRole('button',{name:/Hemograma completo/}).click();
 await d.getByRole('button',{name:'Registrar 2 exames'}).click();
 await expect(page.getByRole('status')).toContainText('Exame registrado');
 await page.getByRole('button',{name:'Recepção',exact:true}).click();
 await page.getByLabel('Nome do tutor').fill('maria');
 await page.getByLabel('Nome do pet').fill('thor');
 await expect(page.locator('.record')).toHaveCount(4);
 await expect(page.locator('.records')).not.toContainText('Carlos');
 await page.getByRole('button',{name:'Tutor',exact:true}).click();
 await page.getByText('Contas fictícias para testar').click();await page.getByRole('button',{name:/Maria Oliveira/}).click();await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Nova senha fictícia').fill('demo-teste123');await page.getByLabel('Confirmar senha fictícia').fill('demo-teste123');await page.getByRole('button',{name:'Criar senha e acessar'}).click();
 await page.getByLabel('Pet',{exact:true}).selectOption('p1');
 await expect(page.locator('.owner article')).toHaveCount(4);
});
test('recepção publica, substitui e remove sem mudar prazo; portal acompanha',async({page})=>{
 await page.getByRole('button',{name:'Recepção',exact:true}).click();
 await page.getByLabel('Protocolo').fill('EX-001');
 const row=page.locator('.record');
 const due=await row.locator('p.muted').innerText();
 await row.getByRole('button',{name:'Anexar laudo'}).click();
 let d=page.getByRole('dialog');
 await expect(d.getByRole('button',{name:'Confirmar simulação'})).toBeDisabled();
 await d.getByRole('button',{name:'Usar PDF fictício'}).click();await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Confirmar simulação'}).click();
 await expect(row.locator('.status')).toHaveText('Disponível');
 await row.getByRole('button',{name:'Substituir'}).click();
 d=page.getByRole('dialog');await d.getByRole('button',{name:'Usar PDF fictício'}).click();await d.getByLabel('Motivo da correção').fill('Correção de teste');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Confirmar simulação'}).click();
 await row.getByRole('button',{name:'Ver como tutor'}).click();
 await expect(page.locator('.owner')).toContainText('Laudo versão 2');
 await page.getByRole('button',{name:'Voltar',exact:true}).click();
 await row.getByRole('button',{name:'Remover'}).click();
 d=page.getByRole('dialog');await d.getByLabel('Motivo da correção').fill('Retirada de teste');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'Confirmar simulação'}).click();
 await expect(row.locator('.status')).toHaveText('Atrasado');
 await expect(row.locator('p.muted')).toHaveText(due);
 await row.getByRole('button',{name:'Ver como tutor'}).click();
 const us=page.locator('.owner article').filter({hasText:'Ultrassonografia abdominal'});
 await expect(us).toContainText('Aguardando resultado');
 await expect(us.getByRole('button')).toHaveCount(0);
});
test('busca combinada distingue homônimos e tutor só vê sua conta fictícia',async({page})=>{
 await page.getByRole('button',{name:'Recepção',exact:true}).click();
 await page.getByLabel('Nome do tutor').fill('carlos');
 await page.getByLabel('Nome do pet').fill('THOR');
 await expect(page.locator('.record')).toHaveCount(1);
 await expect(page.locator('.record')).toContainText('Ecocardiograma');
 await page.getByRole('button',{name:'Tutor',exact:true}).click();
 await page.getByText('Contas fictícias para testar').click();await page.getByRole('button',{name:/Carlos Santos/}).click();await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Nova senha fictícia').fill('demo-teste123');await page.getByLabel('Confirmar senha fictícia').fill('demo-teste123');await page.getByRole('button',{name:'Criar senha e acessar'}).click();
 await expect(page.locator('.owner article')).toHaveCount(1);
 await expect(page.locator('.owner article')).toContainText('Ecocardiograma');
});
test('interface sem rolagem horizontal nas resoluções testadas',async({page})=>{
 for(const role of ['Médico','Recepção','Tutor']){
  await page.getByRole('button',{name:role,exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
 }
});