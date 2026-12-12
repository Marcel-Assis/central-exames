type LiveExamDates={stage:string;requested_on:string;performed_on?:string|null;due_date:string|null;original_due_date?:string|null};
export function clinicToday(timezone:string,now=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function liveUrgency(row:LiveExamDates,today:string){
 if(row.stage==='published')return 'published';
 if(row.stage==='cancelled')return 'cancelled';
 if(!row.due_date)return 'waiting';
 return row.due_date<today?'late':row.due_date===today?'today':'pending';
}
export function liveCommands(row:LiveExamDates,permissions:string[],reportsEnabled:boolean){
 const commands:string[]=[];
 if(permissions.includes('manage')&&!['published','cancelled'].includes(row.stage)){
  if(['requested','waiting'].includes(row.stage))commands.push('perform');
  if(row.stage==='requested'||row.stage==='processing'||row.stage==='review')commands.push('stage');
  if(row.performed_on&&row.due_date)commands.push('reschedule');
  commands.push('assign','cancel');
 }
 if(row.stage==='published'&&reportsEnabled&&permissions.includes('correct'))commands.push('withdraw');
 return commands;
}
export function nextLiveStage(stage:string){return stage==='requested'?'waiting':stage==='processing'?'review':stage==='review'?'processing':null}
