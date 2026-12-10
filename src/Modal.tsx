import {useEffect,useRef} from 'react';
import type {ReactNode} from 'react';
export function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current,previous=document.activeElement;d?.showModal();return()=>{d?.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus()}},[]);
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} aria-label={title}><div className="modal-head"><h2>{title}</h2><button className="quiet" onClick={close} aria-label="Fechar">×</button></div>{children}</dialog>;
}
