// One short-lived client per gateway transaction. Hyperdrive owns pooling.
export function createWorkerPool({makeClient}){
 if(typeof makeClient!=='function')throw Error('Banco indisponível');
 const clients=new Set();
 const close=async c=>{if(clients.delete(c))await c.end()};
 return {
  async connect(){
   const c=makeClient();clients.add(c);
   try{await c.connect()}catch(e){await close(c).catch(()=>{});throw e}
   return {async query(sql,args){
    const r=await c.query(sql,args);
    if(sql==='begin'){
     const v=(await c.query("select session_user as login,current_user as role")).rows[0];
     if(v?.login!=='exames_api_login'||v.role!=='exames_api_login')throw Error('Papel incompatível');
    }
    return r;
   },release:()=>{ /* finalizer closes all clients within this request */ }};
  },
  async close(){await Promise.allSettled([...clients].map(close))}
 };
}
