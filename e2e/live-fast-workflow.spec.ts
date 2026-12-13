import {test,expect} from '@playwright/test';
const clinic='00000000-0000-4000-8000-000000000001',prof='00000000-0000-4000-8000-000000000002',typ='00000000-0000-4000-8000-000000000003',pet='00000000-0000-4000-8000-000000000004';
test('fast launch requires explicit patient, searches catalog, clears next launch and filters queue',async({page})=>{
 const writes:any[]=[];let filters:any={};
 await page.route('**/api/config',r=>r.fulfill({json:{clinicId:clinic,reportsEnabled:false}}));await page.route('**/api/auth',r=>r.fulfill({json:{data:{accessToken:'a.b.c',aal:'aal2',factors:[]}}}));
 await page.route('**/api/exams',async r=>{const d=r.request().postDataJSON();let data:any;
 if(d.operation==='context')data={clinic:{id:clinic,name:'Demo',timezone:'America/Sao_Paulo'},staff:{name:'Doctor demo',role:'doctor',permissions:['register']},types:[{id:typ,name:'Ultrassonografia'},{id:prof,name:'Hemograma'}],professionals:[{id:prof,name:'Doctor',mine:true}],laboratories:[]};
 else if(d.operation==='queue'){filters=d.data;data={rows:[],total:0,counts:{late:2,today:1,published:3,cancelled:1}}}
 else if(d.operation==='lookup')data={found:true,tutor:{name:'Tutor demo'},pets:[{id:pet,name:'Thor'}]};
 else if(d.operation==='register'){writes.push(d.data);data={ok:true}}
 else throw Error('unexpected');await r.fulfill({json:{data}})});
 await page.goto('http://127.0.0.1:4174/');await page.getByLabel('E-mail').fill('staff@example.invalid');await page.getByLabel('Senha',{exact:true}).fill('synthetic');await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await page.getByRole('button',{name:'+ Novo exame'}).click();const d=page.getByRole('dialog');await d.getByLabel('CPF do tutor').fill('52998224725');await d.getByRole('button',{name:'Localizar tutor'}).click();
 await expect(d.getByRole('combobox',{name:'Paciente',exact:true})).toHaveValue('');await d.getByLabel('Buscar tipo de exame').fill('ultra');await expect(d.getByRole('button',{name:'Hemograma',exact:true})).toHaveCount(0);await d.getByRole('button',{name:'Ultrassonografia',exact:true}).click();await d.getByLabel('Realização').selectOption('no');await expect(d.getByRole('button',{name:'Registrar e lançar outro'})).toBeDisabled();
 await d.getByRole('combobox',{name:'Paciente',exact:true}).selectOption(pet);await d.getByRole('button',{name:'Registrar e lançar outro'}).click();await expect(d.getByLabel('CPF do tutor')).toHaveValue('');await expect(d.getByLabel('CPF do tutor')).toBeFocused();expect(writes).toHaveLength(1);expect(writes[0].payload.pet_id).toBe(pet);
 await d.getByRole('button',{name:'Fechar'}).click();const late=page.locator('button.live-metric.late');await late.click();await expect.poll(()=>filters.urgency).toBe('late');await expect(late).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'Limpar filtros'}).click();await expect.poll(()=>filters.urgency).toBeUndefined();await expect(late).toHaveAttribute('aria-pressed','false');
});