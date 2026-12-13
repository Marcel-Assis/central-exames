-- Transactional invalidation only: no clinical fields or actor IDs in payload.
-- PostgreSQL sends notifications only after commit, coalescing identical
-- channel/payload pairs within a transaction. They are hints, not a data feed.
create function exames_private.notify_committed_change() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
 perform pg_notify('exames_change_v1',new.clinic_id::text);
 return new;
end $$;
revoke all on function exames_private.notify_committed_change() from public,anon,authenticated,service_role,exames_gateway;
create trigger exames_audit_notify after insert on exames_private.audit_events
for each row execute function exames_private.notify_committed_change();

-- A staff session must remain authorized when subscribing and waking.
-- Do not expose audit counts, clinical data, or another clinic's revisions.
create function exames_private.gateway_sync_status(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);
 select jsonb_build_object('catalog',c.catalog_revision::text,'staff',c.staff_revision::text,'day',(now() at time zone c.timezone)::date)
 into result from exames_private.clinics c join exames_private.memberships m on m.clinic_id=c.id
 where c.id=p_clinic and c.active and m.auth_user_id=actor and m.active;
 if not found then raise exception using errcode='42501',message='Acesso negado';end if;
 return result;
end $$;
revoke all on function exames_private.gateway_sync_status(uuid) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_sync_status(uuid) to exames_gateway;
