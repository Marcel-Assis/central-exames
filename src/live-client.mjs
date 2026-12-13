import {resumableUpload} from './resumable-upload.mjs';
// Future live interface adapter. No session persistence, no secrets or fallback to demo.
export function createExamClient({clinicId,getToken,fetcher=fetch,resumableEnabled=false,syncEnabled=false}){
 if(typeof clinicId!=='string'||typeof getToken!=='function')throw Error('Configuração inválida');
 const send=async(path,headers,body,signal)=>{
  const token=await getToken();if(!token)throw Object.assign(Error('Sessão encerrada'),{status:401});
  const r=await fetcher(path,{method:'POST',headers:{...headers,Authorization:'Bearer '+token},body,signal,cache:'no-store',redirect:'error',credentials:'same-origin'});
  if(!r.ok)throw Object.assign(Error(r.status===409?'Atualize os dados antes de tentar novamente':'Operação indisponível'),{status:r.status});return r;
 };
 const call=async(operation,data={},signal)=>{const r=await send('/api/exams',{'Content-Type':'application/json'},JSON.stringify({clinicId,operation,data}),signal);return (await r.json()).data};
 const reportHeaders=(examId,extra={})=>({'X-Clinic-Id':clinicId,'X-Exam-Id':examId,...extra});
 return {resumableEnabled,syncEnabled,async syncWait(cursor='',signal){const r=await send('/api/sync/wait',{'X-Clinic-Id':clinicId,'X-Sync-Cursor':cursor},undefined,signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000));return (await r.json()).data},uploadResumable:(examId,version,file,reason,id,signal)=>resumableUpload({send,headers:reportHeaders(examId,{'X-Exam-Version':String(version),'X-Confirmed':'true','X-Reason':encodeURIComponent(reason||'')}),id,file,signal}),ownerProvisionRetry:tutorId=>call('ownerProvisionRetry',{tutorId}),ownerProofStatus:tutorId=>call('ownerProofStatus',{tutorId}),ownerAssistedActivate:(tutorId,data)=>call('ownerAssistedActivate',{tutorId,...data}),ownerRevoke:(tutorId,reason)=>call('ownerRevoke',{tutorId,reason}),members:()=>call('members'),memberSave:(revision,command)=>call('memberSave',{revision,command}),ownerContext:()=>call('ownerContext'),catalog:()=>call('catalog'),catalogSave:(revision,command)=>call('catalogSave',{revision,command}),queue:(filters={},signal)=>call('queue',filters,signal),record:tutorId=>call('record',{tutorId}),recordUpdate:(tutorId,petId,version,record)=>call('recordUpdate',{tutorId,petId,version,record}),context:()=>call('context'),lookup:cpf=>call('lookup',{cpf}),staff:(filters={},signal)=>call('staff',filters,signal),owner:(filters={},signal)=>call('owner',filters,signal),
 register:(cpf,payload,key)=>call('register',{cpf,payload,key}),change:(examId,version,command)=>call('change',{examId,version,command}),
 async upload(examId,version,file,reason='',signal){const r=await send('/api/reports/upload',reportHeaders(examId,{'Content-Type':'application/pdf','X-Exam-Version':String(version),'X-Confirmed':'true','X-Reason':encodeURIComponent(reason)}),file,signal);return (await r.json()).data},
 async read(examId,reportId,preview=false,action='download',signal){const r=await send('/api/reports/read',reportHeaders(examId,{'X-Report-Id':reportId,'X-Preview':String(preview),'X-Action':action}),undefined,signal);return r.blob()},
 async withdraw(examId,version,reason){const r=await send('/api/reports/withdraw',reportHeaders(examId,{'X-Exam-Version':String(version),'X-Reason':encodeURIComponent(reason)}));return (await r.json()).data}};
}
