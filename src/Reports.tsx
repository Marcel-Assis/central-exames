import {useState,useEffect,useRef} from 'react';
import {Modal} from './Modal';
import {preparePdf,samplePdf,reportFilename} from './pdf.mjs';
import type {PdfDocument} from './pdf.mjs';
import type {AccessAction} from './portal.mjs';
import type {Row,ReportAction} from './domain.mjs';
function usePdfUrl(doc?:PdfDocument){
 const [url,setUrl]=useState('');useEffect(()=>{if(!doc){setUrl('');return}const next=URL.createObjectURL(doc.blob);setUrl(next);return()=>URL.revokeObjectURL(next)},[doc]);return url;
}
function PdfLink({url}:{url:string}){return url?<a className="pdf-link" href={url} target="_blank" rel="noopener noreferrer">Abrir prévia do PDF</a>:null}
export function ReportEditor({row,action,close,save}:{row:Row;action:ReportAction;close:()=>void;save:(doc:PdfDocument|undefined,reason:string)=>void}){
 const [doc,setDoc]=useState<PdfDocument>(),[confirmed,setConfirmed]=useState(false),[reason,setReason]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const generation=useRef(0),fileInput=useRef<HTMLInputElement>(null);
 const url=usePdfUrl(doc);
 useEffect(()=>()=>{generation.current++},[]);
 const choose=async(file?:File)=>{const token=++generation.current;setDoc(undefined);setConfirmed(false);setError('');if(!file){setBusy(false);return}setBusy(true);try{const next=await preparePdf(file);if(token===generation.current)setDoc(next)}catch(e){if(token===generation.current)setError(e instanceof Error?e.message:'Falha na leitura')}finally{if(token===generation.current)setBusy(false)}};
 const sample=()=>{generation.current++;setBusy(false);setError('');setConfirmed(false);if(fileInput.current)fileInput.current.value='';setDoc(samplePdf(row.id,row.version+1))};
 const submit=()=>{if(!confirmed||busy||(action!=='remove'&&!doc)||(action!=='publish'&&!reason.trim()))return;try{save(doc,reason);close()}catch(e){setError(e instanceof Error?e.message:'Falha na operação')}};
 return <Modal title={{publish:'Anexar e publicar laudo',replace:'Substituir laudo',remove:'Remover laudo'}[action]} close={close}><div className="subpanel"><strong>{row.pet.name} · {row.type.name}</strong><p>{row.tutor.name||'Tutor sem nome'} · CPF final {row.tutor.cpf.slice(-2)} · {row.id}</p></div><p className="notice">{action==='remove'?'O laudo deixará de aparecer para o tutor. O prazo será mantido. Arquivos já baixados não podem ser revogados.':'Demonstração: use exclusivamente PDFs fictícios. O arquivo permanece na memória deste navegador.'}</p>{action!=='remove'&&<><label>Arquivo PDF<input ref={fileInput} type="file" accept=".pdf,application/pdf" onChange={e=>void choose(e.target.files?.[0])}/></label><button type="button" onClick={sample}>Usar PDF fictício</button>{busy&&<p role="status">Verificando arquivo…</p>}{doc&&<div className="subpanel"><strong>{doc.name}</strong><p className="muted">{Math.ceil(doc.blob.size/1024)} KB · versão {row.version+1}</p><PdfLink url={url}/></div>}</>}{action!=='publish'&&<label>Motivo da correção<input maxLength={240} value={reason} onChange={e=>setReason(e.target.value)}/></label>}{row.reportHistory&&row.reportHistory.length>0&&<details><summary>Histórico de versões</summary><ul>{row.reportHistory.map(v=><li key={v.version}>v{v.version} · {v.state==='published'?'Vigente':'Retirada'} · {v.name}</li>)}</ul></details>}<label className="check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{action==='remove'?'Confirmo a remoção do documento.':'Conferi o paciente e a autorização de publicação.'}</label>{error&&<p role="alert" className="error">{error}</p>}<button className={action==='remove'?'danger full':'primary full'} disabled={!confirmed||busy||(action!=='remove'&&!doc)||(action!=='publish'&&!reason.trim())} onClick={submit}>Confirmar simulação</button></Modal>;
}
export function ReportViewer({row,document,close,onAccess}:{row:Row;document:PdfDocument;close:()=>void;onAccess?:(action:AccessAction)=>void}){
 const url=usePdfUrl(document),filename=reportFilename(row),[notice,setNotice]=useState('');
 const file=new File([document.blob],filename,{type:'application/pdf'});
 const shareable=typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]});
 const share=async()=>{try{await navigator.share({files:[file],title:'Laudo demonstrativo'});onAccess?.('share');setNotice('Compartilhamento concluído.')}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setNotice('Não foi possível compartilhar. Baixe o PDF e envie manualmente.')}};
 return <Modal title={row.type.name} close={close}><p><strong>{row.pet.name}</strong> · {row.id}</p><p>Documento demonstrativo · versão {row.version}</p><p className="muted">Arquivo original, sem alteração. Use o visualizador do navegador para imprimir.</p><div className="report-actions"><PdfLink url={url}/>{url&&<a className="pdf-link" href={url} download={filename} onClick={()=>onAccess?.('download')}>Baixar PDF</a>}{shareable&&<button onClick={()=>void share()}>Compartilhar PDF</button>}</div>{!shareable&&<p className="muted">Compartilhamento de arquivos indisponível neste navegador. Baixe o PDF e envie pelo aplicativo desejado.</p>}{notice&&<p role="status">{notice}</p>}</Modal>;
}
