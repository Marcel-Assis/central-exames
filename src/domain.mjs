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
 return {tutors,pets,exams};
}
export function joined(state){return state.exams.map(e=>{const pet=state.pets.find(p=>p.id===e.petId);const tutor=state.tutors.find(t=>t.id===pet.tutorId);return {...e,pet,tutor,type:catalog.find(c=>c.id===e.typeId)}})}
export function matches(row,filters,today){
 return normalize(row.tutor.name).includes(normalize(filters.tutor))&&normalize(row.pet.name).includes(normalize(filters.pet))&&(!filters.cpf||cpfDigits(row.tutor.cpf)===cpfDigits(filters.cpf))&&normalize(row.id).includes(normalize(filters.protocol))&&(!filters.doctor||row.doctor===filters.doctor)&&(!filters.status||urgency(row,today)===filters.status);
}
export function register(state,input,today){
 const cpf=cpfDigits(input.cpf);if(!validCpf(cpf)||!demoCpfs.includes(cpf))throw Error('Use um CPF de demonstração.');
 if(!doctors.includes(input.doctor))throw Error('Selecione o responsável.');
 if(!input.types.length||new Set(input.types).size!==input.types.length||input.types.some(id=>!catalog.some(c=>c.id===id)))throw Error('Selecione os exames.');
 const tutors=[...state.tutors],pets=[...state.pets];let tutor=tutors.find(t=>t.cpf===cpf);
 if(!tutor){tutor={id:'t'+(tutors.length+1),cpf,name:input.tutorName.trim()};tutors.push(tutor)}
 let pet;
 if(input.petId){pet=pets.find(p=>p.id===input.petId&&p.tutorId===tutor.id);if(!pet)throw Error('Paciente não pertence ao tutor.')}
 else {const name=input.petName.trim();if(!name)throw Error('Informe o nome do pet.');pet={id:'p'+(pets.length+1),tutorId:tutor.id,name};pets.push(pet)}
 const exams=[...state.exams];for(const typeId of input.types){const c=catalog.find(c=>c.id===typeId);exams.push({id:'EX-'+String(exams.length+1).padStart(3,'0'),petId:pet.id,typeId,doctor:input.doctor,date:today,due:input.realized?deadline(today,c.days):null,status:'pending',version:0,events:[{action:'Registro',actor:input.actor}]})}
 return {tutors,pets,exams};
}
export function changeReport(state,id,action,actor){
 const exam=state.exams.find(e=>e.id===id);if(!exam)throw Error('Exame não encontrado.');
 if(action==='remove'&&exam.status!=='published')throw Error('Não há laudo publicado.');
 if(action==='replace'&&exam.status!=='published')throw Error('Não há laudo para substituir.');
 if(action==='publish'&&exam.status!=='pending')throw Error('Exame não está pendente.');
 if(!['remove','replace','publish'].includes(action))throw Error('Operação inválida.');
 return {...state,exams:state.exams.map(e=>e.id!==id?e:{...e,status:action==='remove'?'pending':'published',version:e.version+(action==='remove'?0:1),events:[...e.events,{action,actor}]})};
}