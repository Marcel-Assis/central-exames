import {useEffect,useRef,useState} from 'react';
import {Modal} from '../src/Modal';
import type {createExamClient} from '../src/live-client.mjs';
type Client=ReturnType<typeof createExamClient>;
type Exam={id:string;protocol:string;pet_name:string;exam_name:string;report_id:string|null;report_version:number|null};
function safeName(v:string){return v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,80)||'Laudo'}
export function OwnerReport({client,row,close,mode}:{client:Client;row:Exam;close:()=>void;mode:'view'|'share'}){
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(true);const alive=useRef(true);
 useEffect(()=>{
  alive.current=true;const controller=new AbortController();let objectUrl='';
  setBusy(true);setError('');setFile(null);setUrl('');
  if(!row.report_id){setBusy(false);setError('Laudo indisponível.');return}
  client.read(row.id,row.report_id,false,mode,controller.signal).then(blob=>{
   if(controller.signal.aborted)return;
   if(!blob.size||blob.type.toLowerCase()!=='application/pdf')throw Error('Arquivo inválido');
   const f=new File([blob],[safeName(row.pet_name),safeName(row.exam_name),safeName(row.protocol),'v'+(row.report_version||1)].join('_')+'.pdf',{type:'application/pdf'});
   objectUrl=URL.createObjectURL(f);setFile(f);setUrl(objectUrl);
  }).catch(()=>{if(!controller.signal.aborted)setError('Laudo indisponível. Atualize a consulta.')}).finally(()=>{if(!controller.signal.aborted)setBusy(false)});
  return()=>{alive.current=false;controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[client,row.id,row.report_id,mode]);
 const canShare=!!file&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&(()=>{try{return navigator.canShare({files:[file]})}catch{return false}})();
 const share=async()=>{if(!file||!canShare)return;setNotice('');try{await navigator.share({files:[file],title:'Laudo de '+row.pet_name});if(alive.current)setNotice('Compartilhamento solicitado ao dispositivo.')}catch(e){if(alive.current&&(e as Error)?.name!=='AbortError')setNotice('Compartilhamento indisponível. Baixe o PDF para enviar pelo aplicativo desejado.')}};
 return <Modal title={mode==='view'?'Visualizar laudo':'Compartilhar laudo'} close={close}><p><strong>{row.pet_name} · {row.exam_name}</strong></p><p className="muted">{row.protocol} · Versão {row.report_version||1}</p>{busy&&<p role="status">Preparando documento…</p>}{error&&<p role="alert" className="error">{error}</p>}{file&&url&&<><p className="muted">O documento é disponibilizado em PDF. Não há link público.</p><div className="actions owner-report-actions"><a href={url} target="_blank" rel="noopener noreferrer">Abrir PDF</a><a href={url} download={file.name}>Baixar PDF</a>{canShare&&<button onClick={()=>void share()}>Compartilhar pelo dispositivo</button>}</div>{!canShare&&mode==='share'&&<p className="hint">Baixe o PDF e anexe no WhatsApp, e-mail ou outro aplicativo.</p>}</>}{notice&&<p role="status">{notice}</p>}</Modal>
}
