import {normalize,joined,urgency} from './domain.mjs';
import {readStatus} from './portal.mjs';
export const permissions=['register','manage','publish','correct','preview','catalog','follow','history'];
export const permissionLabels={register:'Registrar exames',manage:'Editar cadastros e exames',publish:'Publicar laudos',correct:'Substituir e remover laudos',preview:'Visualizar como tutor',catalog:'Configurar catálogo e prazos',follow:'Registrar acompanhamentos',history:'Consultar histórico interno'};
export function initialAdministration(){
 return {responsibles:[{name:'Dra. Camila',kind:'doctor',active:true},{name:'Dr. Lucas',kind:'doctor',active:true},{name:'Laboratório A',kind:'lab',active:true}],staff:[{id:'staff-1',name:'Dra. Camila',role:'doctor',responsible:'Dra. Camila',active:true,permissions:[...permissions]},{id:'staff-2',name:'Recepção demo',role:'desk',responsible:'',active:true,permissions:[...permissions]}],clinic:{name:'Central de Exames',welcome:'Consulte os resultados e acompanhe os prazos dos seus pets.',support:'',timezone:'America/Sao_Paulo'},events:[]};
}
export function responsibleNames(state,activeOnly=false){return state.administration.responsibles.filter(r=>!activeOnly||r.active).map(r=>r.name)}
export function allowed(state,id,permission){const s=state.administration.staff.find(x=>x.id===id);return !!s?.active&&s.permissions.includes(permission)}
export function adminEvent(state,action,actor,reason=''){
 return {...state,administration:{...state.administration,events:[...state.administration.events,{action,actor,reason,at:new Date().toISOString()}]}};
}
export function saveResponsible(state,entry,actor){
 const name=entry.name.trim(),list=state.administration.responsibles;
 if(!name||name.length>100||!['doctor','lab'].includes(entry.kind)||typeof entry.active!=='boolean')throw Error('Confira os dados do responsável.');
 const old=list.find(x=>normalize(x.name)===normalize(name));
 if(old&&(old.name!==name||old.kind!==entry.kind))throw Error('Nome já cadastrado ou tipo incompatível.');
 if(old?.active&&!entry.active){
  if(state.administration.staff.some(s=>s.active&&s.role==='doctor'&&s.responsible===name))throw Error('Desative ou altere o vínculo dos funcionários ativos antes de desativar este responsável.');
  if(list.filter(r=>r.active).length===1)throw Error('Mantenha ao menos um responsável ativo para os lançamentos.');
 }
 const next={name,kind:entry.kind,active:entry.active};
 return adminEvent({...state,administration:{...state.administration,responsibles:old?list.map(x=>x.name===name?next:x):[...list,next]}},old?'Responsável atualizado':'Responsável cadastrado',actor,name);
}
export function saveStaff(state,entry,actor){
 const name=entry.name.trim(),list=state.administration.staff;
 if(!name||name.length>100||!['doctor','desk'].includes(entry.role)||typeof entry.active!=='boolean'||!Array.isArray(entry.permissions)||entry.permissions.some(p=>!permissions.includes(p)))throw Error('Confira os dados do funcionário.');
 if(entry.role==='doctor'&&!state.administration.responsibles.some(r=>r.name===entry.responsible&&r.kind==='doctor'&&(!entry.active||r.active)))throw Error('Vincule um médico ativo.');
 if(entry.id&&!list.some(x=>x.id===entry.id))throw Error('Funcionário não encontrado.');
 if(list.some(x=>x.id!==entry.id&&normalize(x.name)===normalize(name)))throw Error('Nome de funcionário já cadastrado.');
 const id=entry.id||'staff-'+(list.length+1),next={id,name,role:entry.role,responsible:entry.role==='doctor'?entry.responsible:'',active:entry.active,permissions:[...new Set(entry.permissions)]};
 return adminEvent({...state,administration:{...state.administration,staff:entry.id?list.map(x=>x.id===id?next:x):[...list,next]}},entry.id?'Acesso atualizado':'Funcionário cadastrado',actor,name);
}
export function saveClinic(state,patch,actor){
 const name=patch.name.trim(),welcome=patch.welcome.trim(),support=patch.support.trim();
 if(!name||name.length>80||!welcome||welcome.length>200||support.length>200)throw Error('Confira os textos da clínica.');
 return adminEvent({...state,administration:{...state.administration,clinic:{...state.administration.clinic,name,welcome,support}}},'Clínica atualizada',actor);
}
export function managementStats(state,today){
 const rows=joined(state),published=rows.filter(r=>r.status==='published'),pending=rows.filter(r=>r.status==='pending');
 return {total:rows.length,pending:pending.length,late:pending.filter(r=>urgency(r,today)==='late').length,published:published.length,consulted:published.filter(r=>readStatus(r).viewed).length,byResponsible:responsibleNames(state).map(name=>({name,total:rows.filter(r=>r.doctor===name).length,pending:pending.filter(r=>r.doctor===name).length,late:pending.filter(r=>r.doctor===name&&urgency(r,today)==='late').length}))};
}
