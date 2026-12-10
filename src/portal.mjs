import {cpfDigits,joined,validDemoCpf} from './domain.mjs';
import {currentReport} from './pdf.mjs';
// Demonstration only. No persistent credential, network, or actual identity proof.
export function demoLogin(state,cpf,password){
 if(!validDemoCpf(cpf))return null;
 const tutor=state.tutors.find(t=>t.cpf===cpfDigits(cpf));
 if(!tutor)return null;
 if(tutor.demoPassword!==undefined)return password===tutor.demoPassword?{id:tutor.id,first:false}:null;
 return cpfDigits(password)===tutor.cpf&&/^[\d.\-\s]+$/.test(password)?{id:tutor.id,first:true}:null;
}
export function activateDemo(state,id,password,confirmation){
 const t=state.tutors.find(x=>x.id===id);if(!t||t.demoPassword!==undefined)throw Error('Primeiro acesso indisponível.');
 if(password!==confirmation||password.length<8||password.length>64||cpfDigits(password)===t.cpf||!password.startsWith('demo-'))throw Error('Use uma senha fictícia de 8 a 64 caracteres começando com demo-, diferente do CPF, e confirme.');
 return {...state,tutors:state.tutors.map(x=>x.id===id?{...x,demoPassword:password}:x)};
}
export function ownerRows(state,id,pet='',filter='all'){
 return joined(state).filter(r=>r.tutor.id===id&&(!pet||r.pet.id===pet)&&(filter==='all'||filter===r.status)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
}
export function recordAccess(state,id,tutorId,version,action,actor,preview,at=new Date().toISOString()){
 const exam=state.exams.find(e=>e.id===id);
 if(!exam||exam.version!==version||!currentReport(state,id,tutorId)||!['view','download','share'].includes(action)||!actor||!Number.isFinite(Date.parse(at)))throw Error('Documento indisponível.');
 const event={version,action,actor,preview,at};
 return {...state,exams:state.exams.map(e=>e.id===id?{...e,accessEvents:[...(e.accessEvents||[]),event]}:e)};
}
export function readStatus(row){
 const events=(row.accessEvents||[]).filter(e=>!e.preview&&e.version===row.version);
 return {viewed:events.some(e=>e.action==='view'),downloaded:events.some(e=>e.action==='download')};
}
