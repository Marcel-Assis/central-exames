import type {State,Row} from './domain.mjs';
export type AccessAction='view'|'download'|'share';
export type AccessEvent={version:number;action:AccessAction;actor:string;preview:boolean;at:string};
export function demoLogin(state:State,cpf:string,password:string):{id:string;first:boolean}|null;
export function activateDemo(state:State,id:string,password:string,confirmation:string):State;
export function ownerRows(state:State,id:string,pet?:string,filter?:string):Row[];
export function recordAccess(state:State,id:string,tutorId:string,version:number,action:AccessAction,actor:string,preview:boolean,at?:string):State;
export function readStatus(row:Row):{viewed:boolean;downloaded:boolean};
