export function normalize(s){return String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ")}

export function cpfDigits(s){return String(s??"").replace(/\D/g,"")}

export function validCpf(s){const n=cpfDigits(s);return n.length===11&&!/^(\d)\1{10}$/.test(n)&&[9,10].every(k=>(n.slice(0,k).split("").reduce((a,x,i)=>a+Number(x)*(k+1-i),0)*10%11)%10===Number(n[k]))}

export function search(rows,tutor,pet,cpf){return rows.filter(r=>normalize(r.tutor).includes(normalize(tutor))&&normalize(r.pet).includes(normalize(pet))&&(!cpfDigits(cpf)||cpfDigits(r.cpf)===cpfDigits(cpf)))}

export function deadline(date,days,business=false){const d=new Date(date+"T12:00:00Z");if(!Number.isInteger(days)||days<0||Number.isNaN(+d))throw new Error("Prazo inválido");for(let i=0;i<days;){d.setUTCDate(d.getUTCDate()+1);if(!business||![0,6].includes(d.getUTCDay()))i++}return d.toISOString().slice(0,10)}

export function urgency(exam,today){if(["published","cancelled"].includes(exam.status))return exam.status;if(!exam.due)return "waiting";return exam.due<today?"late":exam.due===today?"today":"pending"}