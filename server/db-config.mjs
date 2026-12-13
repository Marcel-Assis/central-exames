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
// Test the actual session and both restricted roles, not merely one table grant.
const roleSafety="select current_user as role, not (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls) as safe, exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='exames_private' and c.relkind in ('r','p','v','m','f') and has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) as direct_access from pg_roles where rolname=current_user";
export async function checkDatabase(pool){
 const c=await pool.connect();let discard=false;
 try{
  const r=await c.query("select current_user as role, session_user as session, pg_has_role(current_user,'exames_gateway','SET') as can_set, pg_has_role(current_user,'exames_owner_login','SET') as can_owner, pg_has_role(current_user,'postgres','SET') as can_admin, pg_has_role(current_user,'exames_gateway','USAGE') as inherits_gateway, pg_has_role(current_user,'exames_owner_login','USAGE') as inherits_owner");
  const login=r.rows[0];
  if(login?.role!=='exames_api_login'||login.session!=='exames_api_login'||login.can_set!==true||login.can_owner!==true||login.can_admin!==false||login.inherits_gateway!==false||login.inherits_owner!==false)throw Error('Papel de conexão incorreto');
  const check=async role=>{const q=(await c.query(roleSafety)).rows[0];if(q?.role!==role||q.safe!==true||q.direct_access!==false)throw Error('Privilégios incorretos')};
  await check('exames_api_login');
  await c.query('begin');await c.query('set local role exames_gateway');
  await check('exames_gateway');
  const q=(await c.query("select has_function_privilege(current_user,'exames_private.gateway_context(uuid)','EXECUTE') as can_gateway, has_function_privilege(current_user,'exames_private.gateway_report_reconcile(uuid,uuid,uuid)','EXECUTE') as can_report_reconcile, has_function_privilege(current_user,'exames_private.gateway_owner_assisted_reconcile(uuid,uuid,bytea,text,bytea)','EXECUTE') as can_assisted_reconcile, has_function_privilege(current_user,'exames_private.owner_login_resolve(uuid,bytea)','EXECUTE') as can_resolve")).rows[0];
  if(q?.can_gateway!==true||q.can_report_reconcile!==true||q.can_assisted_reconcile!==true||q.can_resolve!==false)throw Error('Gateway incompatível');
  await c.query('rollback');
  await c.query('begin');await c.query('set local role exames_owner_login');
  await check('exames_owner_login');
  const o=(await c.query("select has_function_privilege(current_user,'exames_private.owner_login_resolve(uuid,bytea)','EXECUTE') as can_resolve, has_function_privilege(current_user,'exames_private.gateway_context(uuid)','EXECUTE') as can_gateway")).rows[0];
  if(o?.can_resolve!==true||o.can_gateway!==false)throw Error('Resolver incompatível');
  await c.query('rollback');
 }catch(e){discard=true;try{await c.query('rollback')}catch{}throw Error('Conexão ou autorização de banco indisponível')}finally{c.release(discard)}
}
