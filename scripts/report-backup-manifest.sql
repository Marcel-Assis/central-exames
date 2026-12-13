-- Export the single JSON value to a protected local volume, never a chat or public artifact.
-- Freeze publication and retention changes before generating manifest and exporting objects.
select jsonb_build_object('format',1,'reports',coalesce(jsonb_agg(jsonb_build_object(
 'key',object_key,'sha256',encode(checksum,'hex'),'bytes',bytes::text) order by object_key),'[]'::jsonb)) as manifest
from exames_private.report_versions where published_at is not null;
