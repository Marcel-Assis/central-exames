// Server configuration only. Never import into the browser bundle.
import {readFile} from 'node:fs/promises';
const ref='yowtiubkjsrnihmyblgl';
export async function databaseOptions(env,read=readFile){
 const host=env.EXAMES_DB_HOST||'',user=env.EXAMES_DB_USER||'',password=env.EXAMES_DB_PASSWORD;
 const direct=host==='db.'+ref+'.supabase.co'&&user==='exames_api_login';
 const pooler=/^aws-[a-z0-9-]+\.pooler\.supabase\.com$/.test(host)&&user==='exames_api_login.'+ref;
 if(!direct&&!pooler||!password||password.length<20||!env.EXAMES_DB_CA_FILE||env.NODE_TLS_REJECT_UNAUTHORIZED==='0')throw Error('Configuração de conexão inválida');
 const ca=await read(env.EXAMES_DB_CA_FILE,'utf8');
 if(typeof ca!=='string'||!ca.includes('-----BEGIN CERTIFICATE-----'))throw Error('Certificado CA ausente');
 return {host,port:5432,user,password,database:'postgres',ssl:{ca,rejectUnauthorized:true,servername:host},max:4,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,statement_timeout:15000,query_timeout:20000,application_name:'central-exames-homologacao'};
}
export async function checkDatabase(pool){
 const c=await pool.connect();let discard=false;
 try{
  const r=await c.query("select current_user as role, session_user as session, pg_has_role(current_user,'exames_gateway','SET') as can_set, pg_has_role(current_user,'postgres','SET') as can_admin");
  if(r.rows[0]?.role!=='exames_api_login'||r.rows[0]?.session!=='exames_api_login'||r.rows[0]?.can_set!==true||r.rows[0]?.can_admin!==false)throw Error('Papel de conexão incorreto');
  await c.query('begin');await c.query('set local role exames_gateway');
  const q=await c.query("select current_user as role, has_table_privilege(current_user,'exames_private.tutors','SELECT') as can_read, has_function_privilege(current_user,'exames_private.gateway_context(uuid)','EXECUTE') as can_gateway");
  if(q.rows[0]?.role!=='exames_gateway'||q.rows[0]?.can_read!==false||q.rows[0]?.can_gateway!==true)throw Error('Privilégios incorretos');
  await c.query('rollback');
 }catch(e){discard=true;try{await c.query('rollback')}catch{}throw Error('Conexão ou autorização de banco indisponível')}finally{c.release(discard)}
}
