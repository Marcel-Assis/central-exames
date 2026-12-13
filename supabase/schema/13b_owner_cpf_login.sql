-- Pre-auth resolution isolated from the staff gateway. Never exposed as public RPC.
create role exames_owner_login nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls noreplication;
grant usage on schema exames_private to exames_owner_login;
grant exames_owner_login to exames_api_login with inherit false,set true;
create function exames_private.owner_login_resolve(p_clinic uuid,p_lookup bytea) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 if p_lookup is null or octet_length(p_lookup)<>32 then return null;end if;
 select jsonb_build_object('id',u.id,'alias',u.email) into result
 from exames_private.tutors t join exames_private.clinics c on c.id=t.clinic_id
 join exames_private.tutor_accounts a on (a.clinic_id,a.tutor_id)=(t.clinic_id,t.id)
 join exames_private.owner_provision_jobs j on (j.clinic_id,j.tutor_id)=(t.clinic_id,t.id)
 join auth.users u on u.id=a.auth_user_id
 where t.clinic_id=p_clinic and t.cpf_lookup=p_lookup and c.active
 and a.identity_state='verified' and a.verified_at is not null and a.revoked_at is null
 and j.linked_at is not null and u.email='tutor-'||j.id::text||'@central-exames.invalid'
 and u.raw_app_meta_data->>'exames_provision_job'=j.id::text
 and u.raw_app_meta_data->>'exames_kind'='tutor_pending'
 and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and (u.banned_until is null or u.banned_until<=now())
 and not exists(select 1 from exames_private.memberships where auth_user_id=u.id);
 return result;
end $$;
revoke all on function exames_private.owner_login_resolve(uuid,bytea) from public,anon,authenticated,service_role,exames_gateway;
grant execute on function exames_private.owner_login_resolve(uuid,bytea) to exames_owner_login;
