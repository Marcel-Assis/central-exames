import {initialAdministration,responsibleNames} from './admin.mjs';
import {samplePdf,MAX_PDF_BYTES,MAX_SESSION_BYTES} from './pdf.mjs';
import {normalize,cpfDigits,validCpf,deadline,urgency} from '../prototype/core.mjs';
export {normalize,cpfDigits,validCpf,deadline,urgency};
export const catalog=[{id:'us',name:'Ultrassonografia abdominal',days:2},{id:'he',name:'Hemograma completo',days:1},{id:'bio',name:'Perfil bioquímico',days:2},{id:'rx',name:'Radiografia',days:1},{id:'eco',name:'Ecocardiograma',days:3}];
export const doctors=['Dra. Camila','Dr. Lucas','Laboratório A'];
export const demoCpfs=['52998224725','11144477735','12345678909'];
export function seed(today){
 const tutors=[{id:'t1',cpf:demoCpfs[0],name:'Maria Oliveira (demo)'},{id:'t2',cpf:demoCpfs[1],name:'Carlos Santos (demo)'}];
 const pets=[{id:'p1',tutorId:'t1',name:'Thor'},{id:'p2',tutorId:'t1',name:'Luna'},{id:'p3',tutorId:'t2',name:'Thor'}];
 const previous=new Date(today+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-2);
 const exams=[{id:'EX-001',petId:'p1',typeId:'us',doctor:doctors[0],date:previous.toISOString().slice(0,10),due:previous.toISOString().slice(0,10),status:'pending',version:0,events:[]},{id:'EX-002',petId:'p1',typeId:'he',doctor:doctors[2],date:today,due:today,status:'pending',version:0,events:[]},{id:'EX-003',petId:'p2',typeId:'rx',doctor:doctors[1],date:today,due:today,status:'published',version:1,events:[]},{id:'EX-004',petId:'p3',typeId:'eco',doctor:doctors[1],date:today,due:deadline(today,3),status:'pending',version:0,events:[]}];
 return {administration:initialAdministration(),tutors,pets,exams:exams.map(e=>({...e,typeName:catalog.find(c=>c.id===e.typeId).name,...(e.status==='published'?{document:samplePdf(e.id,e.version),reportHistory:[{version:e.version,state:'published',name:'exemplo-ficticio.pdf'}]}:{})})),settings:{catalog:catalog.map(c=>({...c,business:false,active:true})),rules:[],favorites:{[doctors[0]]:['us','rx'],[doctors[1]]:['eco'],[doctors[2]]:['he','bio']},holidays:[]}};
}
export const stageLabels={requested:'Solicitado',waiting:'Aguardando realização',processing:'Em processamento',review:'Em revisão',published:'Disponível',cancelled:'Cancelado'};
export function examStage(exam){return exam.status==='published'?'published':exam.status==='cancelled'?'cancelled':exam.stage||(exam.due?(exam.version>0?'review':'processing'):'requested')}
export function stageOptions(exam){if(exam.status!=='pending')return [];const stage=examStage(exam);return stage==='requested'?['waiting']:stage==='processing'?['review']:stage==='review'?['processing']:[]}
export function joined(state){return state.exams.map(e=>{const pet=state.pets.find(p=>p.id===e.petId);const tutor=state.tutors.find(t=>t.id===pet.tutorId);return {...e,pet,tutor,type:{...state.settings.catalog.find(c=>c.id===e.typeId),name:e.typeName||state.settings.catalog.find(c=>c.id===e.typeId).name}}})}
export function matches(row,filters,today){
 return normalize(row.tutor.name).includes(normalize(filters.tutor))&&normalize(row.pet.name).includes(normalize(filters.pet))&&(!filters.cpf||cpfDigits(row.tutor.cpf)===cpfDigits(filters.cpf))&&normalize(row.id).includes(normalize(filters.protocol))&&(!filters.doctor||row.doctor===filters.doctor)&&(!filters.status||urgency(row,today)===filters.status)&&(!filters.stage||examStage(row)===filters.stage)&&(!filters.from||row.date>=filters.from)&&(!filters.to||row.date<=filters.to);
}
export function validDemoCpf(value){return /^[\d.\-\s]+$/.test(value)&&demoCpfs.includes(cpfDigits(value))&&validCpf(value)}
export function possibleDuplicates(state,input,today){
 if(!input.petId)return [];
 const tutor=state.tutors.find(t=>t.cpf===cpfDigits(input.cpf));
 if(!tutor||!state.pets.some(p=>p.id===input.petId&&p.tutorId===tutor.id))return [];
 return state.exams.filter(e=>e.petId===input.petId&&e.date===today&&e.doctor===input.doctor&&e.status!=='cancelled'&&input.types.includes(e.typeId));
}
export function register(state,input,today){
 const cpf=cpfDigits(input.cpf);if(!validDemoCpf(input.cpf))throw Error('Use um CPF de demonstração.');
 if(!responsibleNames(state,true).includes(input.doctor))throw Error('Selecione o responsável pelo laudo.');
 if(input.requester&&!state.administration.responsibles.some(r=>r.name===input.requester&&r.kind==='doctor'&&r.active))throw Error('Solicitante deve ser um médico ativo.');
 if(input.executor&&!responsibleNames(state,true).includes(input.executor))throw Error('Executor inválido.');
 if(!input.actor.trim())throw Error('Identifique o ator do registro.');
 if(!input.types.length||new Set(input.types).size!==input.types.length||input.types.some(id=>!state.settings.catalog.some(c=>c.id===id&&c.active)))throw Error('Selecione os exames.');
 const duplicates=possibleDuplicates(state,input,today);
 if(duplicates.length&&input.confirmDuplicate!==true)throw Error('Possível duplicidade: confirme o novo lançamento.');
 if(input.tutorName.trim().length>120||input.petName.trim().length>80)throw Error('Confira o tamanho dos nomes.');
 const tutors=[...state.tutors],pets=[...state.pets];let tutor=tutors.find(t=>t.cpf===cpf);
 if(!tutor){tutor={id:'t'+(tutors.length+1),cpf,name:input.tutorName.trim()};tutors.push(tutor)}
 let pet;
 if(input.petId){pet=pets.find(p=>p.id===input.petId&&p.tutorId===tutor.id);if(!pet)throw Error('Paciente não pertence ao tutor.')}
 else {const name=input.petName.trim();if(!name)throw Error('Informe o nome do pet.');pet={id:'p'+(pets.length+1),tutorId:tutor.id,name};pets.push(pet)}
 const exams=[...state.exams];for(const typeId of input.types){const c=state.settings.catalog.find(c=>c.id===typeId),policy=resolvePolicy(state,typeId,input.doctor);exams.push({typeName:c.name,policy,id:'EX-'+String(exams.length+1).padStart(3,'0'),petId:pet.id,typeId,doctor:input.doctor,requester:input.requester||null,executor:input.executor||null,createdBy:input.actor,date:today,performedAt:input.realized?today:null,originalDue:input.realized?calculateDue(today,policy):null,due:input.realized?calculateDue(today,policy):null,status:'pending',stage:input.realized?'processing':'requested',version:0,events:[{action:'Registro',actor:input.actor,at:new Date().toISOString(),...(duplicates.some(e=>e.typeId===typeId)?{reason:'Repetição confirmada explicitamente'}:{})}]})}
 return {...state,tutors,pets,exams};
}
export function changeReport(state,id,action,actor,document,reason=''){
 const exam=state.exams.find(e=>e.id===id);if(!exam)throw Error('Exame não encontrado.');
 if(!['remove','replace','publish'].includes(action))throw Error('Operação inválida.');
 if(action==='remove'&&exam.status!=='published')throw Error('Não há laudo publicado.');
 if(action==='replace'&&exam.status!=='published')throw Error('Não há laudo para substituir.');
 if(action==='publish'&&(!exam.due||exam.status!=='pending'))throw Error('Exame ainda não está pronto para publicação.');
 if(!actor.trim())throw Error('Identifique o responsável pela operação.');
 if(action!=='publish'&&(!reason.trim()||reason.trim().length>240))throw Error('Informe o motivo da correção.');
 if(action!=='remove'){
  if(!(document?.blob instanceof Blob)||document.blob.type!=='application/pdf'||!document.blob.size||document.blob.size>MAX_PDF_BYTES||!document.name)throw Error('Anexe um PDF válido.');
  const total=state.exams.filter(e=>e.id!==id).reduce((s,e)=>s+(e.document?.blob.size||0),0)+document.blob.size;
  if(total>MAX_SESSION_BYTES)throw Error('Limite de documentos da sessão atingido.');
 }
 const at=new Date().toISOString(),history=(exam.reportHistory||[]).map(v=>v.state==='published'?{...v,state:'withdrawn',withdrawnAt:at}:v);
 const version=exam.version+(action==='remove'?0:1);
 if(action!=='remove')history.push({version,state:'published',name:document.name,bytes:document.blob.size,publishedAt:at});
 return {...state,exams:state.exams.map(e=>e.id!==id?e:{...e,status:action==='remove'?'pending':'published',stage:action==='remove'?'review':'published',version,document:action==='remove'?undefined:document,reportHistory:history,events:[...e.events,{action,actor,at,...(reason.trim()?{reason:reason.trim()}:{}),next:'v'+version}]})};
}
export function isDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T12:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===value}
export function updateTutor(state,id,name,actor){
 const tutor=state.tutors.find(t=>t.id===id);if(!tutor)throw Error('Tutor não encontrado.');
 const clean=name.trim();if(clean.length>120)throw Error('Nome muito longo.');
 return {...state,tutors:state.tutors.map(t=>t.id===id?{...t,name:clean,events:[...(t.events||[]),{action:'Cadastro atualizado',actor,at:new Date().toISOString()}]}:t)};
}
export function updatePet(state,id,patch,actor){
 const pet=state.pets.find(p=>p.id===id);if(!pet)throw Error('Pet não encontrado.');
 const name=patch.name.trim(),species=patch.species.trim(),breed=patch.breed.trim();
 if(!name||name.length>80||species.length>50||breed.length>80)throw Error('Confira os campos do pet.');
 return {...state,pets:state.pets.map(p=>p.id===id?{...p,name,species,breed,events:[...(p.events||[]),{action:'Cadastro atualizado',actor,at:new Date().toISOString()}]}:p)};
}
export function changeExam(state,id,command,actor,today){
 const exam=state.exams.find(e=>e.id===id);if(!exam)throw Error('Exame não encontrado.');
 if(exam.status!=='pending')throw Error('Somente exames pendentes podem ser alterados.');
 let patch,event;
 if(command.kind==='perform'){
  if(exam.due)throw Error('Exame já realizado.');
  if(!isDate(command.date)||command.date<exam.date||command.date>today)throw Error('Data de realização inválida.');
  const policy=exam.policy||resolvePolicy(state,exam.typeId,exam.doctor),due=calculateDue(command.date,policy);
  patch={performedAt:command.date,due,originalDue:due,stage:'processing'};event={action:'Realização confirmada',actor};
 }else if(command.kind==='stage'){
  if(!stageOptions(exam).includes(command.stage)||!command.reason.trim()||command.reason.trim().length>240)throw Error('Transição inválida ou motivo ausente.');
  patch={stage:command.stage};event={action:'Etapa operacional alterada',actor,reason:command.reason.trim(),previous:stageLabels[examStage(exam)],next:stageLabels[command.stage]};
 }else if(command.kind==='reschedule'){
  if(!exam.due||!isDate(command.date)||command.date<(exam.performedAt||exam.date)||!command.reason.trim())throw Error('Informe um prazo válido e o motivo.');
  patch={due:command.date,originalDue:exam.originalDue||exam.due};event={action:'Prazo alterado',actor,reason:command.reason.trim(),previous:exam.due,next:command.date};
 }else if(command.kind==='assign'){
  if(!responsibleNames(state,true).includes(command.doctor)||!command.reason.trim())throw Error('Informe o responsável e o motivo.');
  patch={doctor:command.doctor};event={action:'Responsável alterado',actor,reason:command.reason.trim(),previous:exam.doctor,next:command.doctor};
 }else if(command.kind==='cancel'){
  if(!command.reason.trim())throw Error('Informe o motivo do cancelamento.');
  patch={status:'cancelled',stage:'cancelled'};event={action:'Exame cancelado',actor,reason:command.reason.trim()};
 }else throw Error('Operação inválida.');
 return {...state,exams:state.exams.map(e=>e.id===id?{...e,...patch,events:[...e.events,{...event,at:new Date().toISOString()}]}:e)};
}

export function resolvePolicy(state,typeId,doctor){
 const c=state.settings.catalog.find(x=>x.id===typeId);if(!c)throw Error('Tipo de exame inválido.');
 const rule=state.settings.rules.find(r=>r.typeId===typeId&&r.doctor===doctor);
 return {days:rule?.days??c.days,business:rule?.business??c.business,holidays:[...state.settings.holidays]};
}
export function calculateDue(start,policy){
 if(!isDate(start)||!Number.isInteger(policy.days)||policy.days<0||policy.days>365)throw Error('Prazo inválido.');
 if(!policy.business)return deadline(start,policy.days);
 const date=new Date(start+'T12:00:00Z'),holidays=new Set(policy.holidays);let count=0;
 while(count<policy.days){date.setUTCDate(date.getUTCDate()+1);if(![0,6].includes(date.getUTCDay())&&!holidays.has(date.toISOString().slice(0,10)))count++}
 return date.toISOString().slice(0,10);
}
function validatePolicy(days,business){if(!Number.isInteger(days)||days<0||days>365||typeof business!=='boolean')throw Error('Prazo deve ser um inteiro de 0 a 365 dias.')}
export function saveExamType(state,patch){
 const name=patch.name.trim();validatePolicy(patch.days,patch.business);
 if(!name||name.length>120||typeof patch.active!=='boolean')throw Error('Informe um nome válido.');
 const entries=state.settings.catalog;
 if(entries.some(c=>c.id!==patch.id&&normalize(c.name)===normalize(name)))throw Error('Já existe um exame com esse nome.');
 if(patch.id&&!entries.some(c=>c.id===patch.id))throw Error('Tipo de exame não encontrado.');
 const id=patch.id||'type-'+(entries.length+1);
 const next={id,name,days:patch.days,business:patch.business,active:patch.active};
 return {...state,settings:{...state.settings,catalog:patch.id?entries.map(c=>c.id===id?next:c):[...entries,next]}};
}
export function saveRule(state,rule){
 if(!responsibleNames(state,true).includes(rule.doctor)||!state.settings.catalog.some(c=>c.id===rule.typeId))throw Error('Regra inválida.');
 validatePolicy(rule.days,rule.business);
 const rules=state.settings.rules.filter(r=>r.typeId!==rule.typeId||r.doctor!==rule.doctor);
 return {...state,settings:{...state.settings,rules:[...rules,{...rule}]}};
}
export function removeRule(state,typeId,doctor){return {...state,settings:{...state.settings,rules:state.settings.rules.filter(r=>r.typeId!==typeId||r.doctor!==doctor)}}}
export function toggleFavorite(state,doctor,id){
 if(!responsibleNames(state,true).includes(doctor)||!state.settings.catalog.some(c=>c.id===id&&c.active))throw Error('Favorito inválido.');
 const current=state.settings.favorites[doctor]||[];
 return {...state,settings:{...state.settings,favorites:{...state.settings.favorites,[doctor]:current.includes(id)?current.filter(x=>x!==id):[...current,id]}}};
}
export function setHolidays(state,dates){
 if(dates.some(d=>!isDate(d)))throw Error('Data de feriado inválida.');
 return {...state,settings:{...state.settings,holidays:[...new Set(dates)].sort()}};
}
