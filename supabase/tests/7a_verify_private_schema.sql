-- Read-only verification. No records inserted.
select count(*) as tables, count(*) filter(where c.relrowsecurity and c.relforcerowsecurity) as rls_forced,
 count(*) filter(where has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE')) as client_grants
from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='exames_private' and c.relkind='r';
select has_schema_privilege('anon','exames_private','USAGE') as anon_schema_usage,has_schema_privilege('authenticated','exames_private','USAGE') as authenticated_schema_usage;
select count(*) as policies from pg_policies where schemaname='exames_private';
