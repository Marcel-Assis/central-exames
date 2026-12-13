-- Aggregate-only comparison; does not delete or disclose keys.
with reports as (select object_key,state,published_at from exames_private.report_versions),
objects as (select name from storage.objects where bucket_id='central-exames-laudos')
select (select count(*) from reports) as report_versions,
(select count(*) from objects) as stored_objects,
(select count(*) from reports r where r.published_at is not null and not exists(select 1 from objects o where o.name=r.object_key)) as missing_ever_published,
(select count(*) from reports r where r.published_at is null and not exists(select 1 from objects o where o.name=r.object_key)) as unpublished_without_object,
(select count(*) from objects o where not exists(select 1 from reports r where r.object_key=o.name)) as unreferenced_objects,
(select count(*) from reports r where r.published_at is null and exists(select 1 from objects o where o.name=r.object_key)) as unpublished_with_object;
