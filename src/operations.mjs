import {urgency,joined,normalize} from './domain.mjs';
const rank={late:0,today:1,pending:2,waiting:3,published:4,cancelled:5};
export function prioritize(rows,today){
 return [...rows].sort((a,b)=>rank[urgency(a,today)]-rank[urgency(b,today)]||(a.due||'9999').localeCompare(b.due||'9999')||a.id.localeCompare(b.id));
}
export function queueRows(rows,queue,today){
 if(queue==='all')return rows;
 if(queue==='open')return rows.filter(r=>r.status==='pending');
 if(queue==='urgent')return rows.filter(r=>['late','today'].includes(urgency(r,today)));
 if(queue==='multiple'){
  const counts=new Map();for(const r of rows)if(r.status==='pending')counts.set(r.tutor.id,(counts.get(r.tutor.id)||0)+1);
  return rows.filter(r=>r.status==='pending'&&counts.get(r.tutor.id)>1);
 }
 throw Error('Fila inválida.');
}
export function groupRows(rows,mode,today){
 const ordered=prioritize(rows,today);if(mode==='none')return [{id:'all',label:'',rows:ordered}];
 if(!['doctor','tutor'].includes(mode))throw Error('Agrupamento inválido.');
 const groups=new Map();
 for(const row of ordered){
  const id=mode==='doctor'?row.doctor:row.tutor.id;
  const label=mode==='doctor'?row.doctor:(row.tutor.name||'Tutor sem nome')+' · CPF final '+row.tutor.cpf.slice(-2);
  if(!groups.has(id))groups.set(id,{id,label,rows:[]});
  groups.get(id).rows.push(row);
 }
 return [...groups.values()];
}
export function operationalStats(rows,today){
 const open=queueRows(rows,'open',today),urgent=queueRows(rows,'urgent',today),multiple=queueRows(rows,'multiple',today);
 return {open:open.length,urgent:urgent.length,tutors:new Set(open.map(r=>r.tutor.id)).size,multiple:new Set(multiple.map(r=>r.tutor.id)).size};
}
export const outcomes=['Solicitação de laudo','Retorno recebido','Sem retorno','Previsão informada ao tutor','Observação interna'];
export function recordFollowup(state,id,outcome,note,actor,at=new Date().toISOString()){
 const exam=state.exams.find(e=>e.id===id);
 if(!exam||exam.status!=='pending')throw Error('Acompanhe apenas exames pendentes.');
 if(!outcomes.includes(outcome)||!actor.trim()||!Number.isFinite(Date.parse(at)))throw Error('Registro inválido.');
 const clean=note.trim();if(clean.length>300||!clean)throw Error('Informe uma observação de até 300 caracteres.');
 return {...state,exams:state.exams.map(e=>e.id===id?{...e,events:[...e.events,{action:outcome,actor,reason:clean,at,kind:'followup'}]}:e)};
}
export function activity(state,query=''){
 const rows=joined(state),entries=[];
 for(const row of rows)for(const [index,event] of row.events.entries())entries.push({id:row.id+'-'+index,reference:row.id,label:row.pet.name+' · '+row.type.name,event});
 for(const tutor of state.tutors)for(const [index,event] of (tutor.events||[]).entries())entries.push({id:tutor.id+'-'+index,reference:tutor.id,label:tutor.name||'Tutor sem nome',event});
 for(const pet of state.pets)for(const [index,event] of (pet.events||[]).entries())entries.push({id:pet.id+'-'+index,reference:pet.id,label:pet.name,event});
 for(const [index,event] of state.administration.events.entries())entries.push({id:'admin-'+index,reference:'Configuração',label:'Clínica',event});
 for(const row of rows)for(const [index,event] of (row.accessEvents||[]).entries())entries.push({id:row.id+'-access-'+index,reference:row.id,label:row.pet.name+' · '+row.type.name,event:{action:({view:'Consulta de laudo',download:'Download solicitado',share:'Compartilhamento'})[event.action]+(event.preview?' (administrativo)':' (tutor)'),actor:event.actor,at:event.at,reason:'Versão '+event.version}});
 return entries.filter(e=>normalize([e.reference,e.label,e.event.action,e.event.actor,e.event.reason||''].join(' ')).includes(normalize(query))).sort((a,b)=>(b.event.at||'').localeCompare(a.event.at||''));
}
