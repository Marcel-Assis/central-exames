export const MAX_PDF_BYTES=10*1024*1024;
export const MAX_SESSION_BYTES=50*1024*1024;
const ascii=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'?');
const literal=s=>ascii(s).replace(/[\\()]/g,'\\$&');
export function samplePdf(reference='DEMO',version=1){
 const lines=['DOCUMENTO FICTICIO - SEM VALIDADE CLINICA','Central de Exames - demonstracao','Protocolo: '+reference,'Versao: '+version,'Nao contem resultado medico.'];
 const stream='BT /F1 15 Tf 48 740 Td '+lines.map((x,i)=>(i?'0 -26 Td ':'')+'('+literal(x)+') Tj').join('\n')+'\nET\n';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
 let out='%PDF-1.4\n';const offsets=[0];objects.forEach((o,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 const start=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
 return {blob:new Blob([out],{type:'application/pdf'}),name:'exemplo-ficticio.pdf'};
}
export async function preparePdf(file){
 if(!(file instanceof Blob)||!file.size||file.size>MAX_PDF_BYTES)throw Error('Selecione um PDF de até 10 MB.');
 const name=String(file.name||'documento.pdf');if(!/\.pdf$/i.test(name)||file.type&&file.type!=='application/pdf')throw Error('Somente arquivos PDF.');
 const start=await file.slice(0,8).text(),end=await file.slice(Math.max(0,file.size-2048)).text();
 if(!/^%PDF-\d\.\d/.test(start)||! /%%EOF\s*$/.test(end))throw Error('O arquivo não apresenta uma estrutura básica de PDF válida.');
 return {blob:new Blob([file],{type:'application/pdf'}),name:name.split(/[\\/]/).pop().slice(0,160)};
}
export function reportFilename(row){
 const safe=s=>ascii(s).replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,70)||'Exame';
 return [safe(row.pet.name),safe(row.type.name),row.date,row.id,'v'+row.version].join('_')+'.pdf';
}
export function currentReport(state,id,tutorId){
 const row=state.exams.find(e=>e.id===id),pet=state.pets.find(p=>p.id===row?.petId);
 return row?.status==='published'&&pet?.tutorId===tutorId&&row.document?.blob instanceof Blob?row.document:null;
}
