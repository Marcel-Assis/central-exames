import {useEffect,useRef,useState} from 'react';
import type {createExamClient} from '../src/live-client.mjs';
type Client=ReturnType<typeof createExamClient>;
type SyncStatus='disabled'|'connecting'|'connected'|'fallback'|'offline';
type Revision={cursor:string;healthy:boolean;catalog:string;staff:string;day:string};
export function useClinicSync({client,enabled,canApply,apply,onDenied}:{client:Client;enabled:boolean;canApply:()=>boolean;apply:(contextChanged:boolean)=>void;onDenied:()=>void}){
 const callbacks=useRef({canApply,apply,onDenied});callbacks.current={canApply,apply,onDenied};
 const [status,setStatus]=useState<SyncStatus>(enabled?'connecting':'disabled');
 useEffect(()=>{
  if(!enabled){setStatus('disabled');return}
  let stopped=false,running=false,timer:ReturnType<typeof setTimeout>|undefined,controller:AbortController|undefined;
  let previous:Revision|undefined,pending=false,contextDirty=false,delay=1000,lastFull=0;
  const flush=()=>{if(stopped||!pending||document.hidden||!navigator.onLine||!callbacks.current.canApply())return;pending=false;const update=contextDirty;contextDirty=false;lastFull=Date.now();callbacks.current.apply(update)};
  const schedule=(ms:number)=>{if(stopped)return;clearTimeout(timer);timer=setTimeout(()=>void poll(),ms)};
  async function poll(){
   if(stopped||running)return;
   if(document.hidden){schedule(5000);return}
   if(!navigator.onLine){setStatus('offline');schedule(5000);return}
   running=true;controller=new AbortController();
   try{
    const r:Revision=await client.syncWait(previous?.cursor||'',controller.signal);
    if(stopped)return;
    if(!r||typeof r.cursor!=='string'||typeof r.healthy!=='boolean'||typeof r.catalog!=='string'||typeof r.staff!=='string'||typeof r.day!=='string')throw Error('Resposta inválida');
    if(!previous||previous.catalog!==r.catalog||previous.staff!==r.staff){contextDirty=true;pending=true}
    if(!previous||r.cursor!==previous.cursor||r.day!==previous.day||!r.healthy||Date.now()-lastFull>=60000)pending=true;
    previous=r;delay=1000;setStatus(r.healthy?'connected':'fallback');flush();schedule(r.healthy?150:3000);
   }catch(e){
    if(stopped)return;
    if(controller?.signal.aborted){if(!navigator.onLine)setStatus('offline');schedule(document.hidden||!navigator.onLine?5000:0);return}
    const code=(e as {status?:number}).status;
    if(code===401||code===403){stopped=true;callbacks.current.onDenied();return}
    setStatus(navigator.onLine?'fallback':'offline');schedule(delay);delay=Math.min(30000,delay*2);
   }finally{running=false}
  }
  const wake=()=>{if(!document.hidden&&navigator.onLine){pending=true;contextDirty=true;flush();if(!running)schedule(0)}else{controller?.abort();if(!navigator.onLine)setStatus('offline')}};
  const applyTimer=setInterval(flush,1000);
  window.addEventListener('online',wake);window.addEventListener('offline',wake);document.addEventListener('visibilitychange',wake);
  schedule(0);
  return()=>{stopped=true;clearTimeout(timer);clearInterval(applyTimer);controller?.abort();window.removeEventListener('online',wake);window.removeEventListener('offline',wake);document.removeEventListener('visibilitychange',wake)};
 },[client,enabled]);
 return status;
}
