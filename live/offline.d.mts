export type Job={kind?:'report';id:string;cpf:string;payload:Record<string,any>;createdAt:number;phase:'lookup'|'send'|'review';reason?:string;reviewKind?:'patient'|'lookup'|'sent'};
export type Outbox={list():Promise<Job[]>;put(j:Job):Promise<void>;putReport(j:Job,file:Blob):Promise<void>;readReport(j:Job):Promise<Blob>;remove(id:string):Promise<void>;lock<T>(fn:()=>Promise<T>):Promise<T>;syncLock<T>(fn:()=>Promise<T>):Promise<T>};
export function validCpf(s:string):boolean;
export function temporary(e:unknown):boolean;
export function createOutbox(config:{scope:string;key:string}):Promise<Outbox>;
export function syncJob(j:Job,client:any,store:Outbox,active?:()=>boolean):Promise<'review'|'sent'|'waiting'>;
