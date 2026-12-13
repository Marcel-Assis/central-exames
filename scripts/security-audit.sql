-- Read-only release gate. Run as project administrator in the correct project.
-- No records, credentials, CPF or report metadata are returned.
with checks as (
 select
  (select count(*) >= 18 and bool_and(c.relrowsecurity and c.relforcerowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='exames_private' and c.relkind in ('r','p')) as private_rls,
  not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='exames_private' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE'))) as no_public_functions,
  not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='exames_private' and p.prosecdef and not ('search_path=pg_catalog'=any(coalesce(p.proconfig,array[]::text[])))) as fixed_search_path,
  not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join (values ('anon'),('authenticated'),('exames_api_login'),('exames_gateway'),('exames_owner_login')) r(name) where n.nspname='exames_private' and c.relkind in ('r','p','v','m','f') and has_table_privilege(r.name,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) as no_direct_tables,
  coalesce((select not public and file_size_limit is null and allowed_mime_types=array['application/pdf']::text[] from storage.buckets where id='central-exames-laudos'),false) as private_pdf_bucket,
  exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='central_exames_deny_direct' and permissive='RESTRICTIVE' and cmd='ALL' and roles @> array['anon','authenticated']::name[] and qual='(bucket_id <> ''central-exames-laudos''::text)' and with_check=qual) as restrictive_storage,
  coalesce((select relrowsecurity from pg_class where oid='storage.objects'::regclass),false) as storage_rls,
  not pg_has_role('exames_api_login','postgres','SET') and pg_has_role('exames_api_login','exames_gateway','SET') and pg_has_role('exames_api_login','exames_owner_login','SET') and not pg_has_role('exames_api_login','exames_gateway','USAGE') and not pg_has_role('exames_api_login','exames_owner_login','USAGE') as role_isolation,
  not exists(select 1 from pg_roles where rolname in ('exames_api_login','exames_gateway','exames_owner_login') and (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls)) as no_admin_roles
)
select * from checks;
