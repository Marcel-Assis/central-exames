-- Staff administration: only existing confirmed Auth accounts; no password management.
alter table exames_private.clinics add column staff_revision bigint not null default 1 check(staff_revision>0);
create function exames_private.gateway_members(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);
 perform exames_private.require_staff(p_clinic,'admin');
 if not exists(select 1 from exames_private.memberships m where m.clinic_id=p_clinic and m.auth_user_id=actor and m.role='admin') then raise exception using errcode='42501',message='Acesso negado';end if;
 select jsonb_build_object('revision',c.staff_revision,'self',actor,
 'members',(select coalesce(jsonb_agg(to_jsonb(q) order by q.display_name,q.id),'[]'::jsonb) from (
 select m.auth_user_id as id,m.display_name,m.role,m.active,
 (select coalesce(jsonb_agg(mp.permission order by mp.permission),'[]'::jsonb) from exames_private.membership_permissions mp where mp.clinic_id=m.clinic_id and mp.auth_user_id=m.auth_user_id) as permissions,
 (select p.id from exames_private.professionals p where p.clinic_id=m.clinic_id and p.auth_user_id=m.auth_user_id order by p.id limit 1) as professional_id
 from exames_private.memberships m where m.clinic_id=p_clinic) q),
 'professionals',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'active',p.active,'member_id',p.auth_user_id) order by p.name,p.id),'[]'::jsonb) from exames_private.professionals p where p.clinic_id=p_clinic))
 into result from exames_private.clinics c where c.id=p_clinic;
 return result;
end $$;
create function exames_private.gateway_member_save(p_clinic uuid,p_expected bigint,p_command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; target uuid; prof uuid; v_revision bigint; n text; v_role text; enabled boolean; perms text[]; old_role text;
begin
 actor:=exames_private.require_live_session(true);
 select staff_revision into v_revision from exames_private.clinics where id=p_clinic and active for update;
 if not found then raise exception using errcode='42501',message='Acesso negado';end if;
 perform exames_private.require_staff(p_clinic,'admin');
 if not exists(select 1 from exames_private.memberships m where m.clinic_id=p_clinic and m.auth_user_id=actor and m.role='admin') then raise exception using errcode='42501',message='Acesso negado';end if;
 if p_expected is null or p_expected<>v_revision then raise exception using errcode='40001',message='Configuração desatualizada';end if;
 if jsonb_typeof(p_command) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_command) x where x not in ('id','name','role','active','permissions','professional_id')) then raise exception using errcode='22023',message='Cadastro inválido';end if;
 target:=(p_command->>'id')::uuid;prof:=(p_command->>'professional_id')::uuid;n:=nullif(trim(p_command->>'name'),'');v_role:=p_command->>'role';enabled:=(p_command->>'active')::boolean;
 if target is null or target=actor then raise exception using errcode='42501',message='Não é permitido alterar a própria conta';end if;
 if n is null or length(n)>120 or v_role is null or v_role not in ('doctor','desk','admin') or enabled is null or jsonb_typeof(p_command->'permissions') is distinct from 'array' then raise exception using errcode='22023',message='Cadastro inválido';end if;
 select coalesce(array_agg(distinct x),'{}'::text[]) into perms from jsonb_array_elements_text(p_command->'permissions') x;
 if array_position(perms,null) is not null or exists(select 1 from unnest(perms) x where x not in ('register','manage','publish','correct','preview','catalog','follow','history','admin')) or (('admin'=any(perms))<>(v_role='admin')) or (v_role<>'doctor' and prof is not null) or (v_role='doctor' and enabled and prof is null) then raise exception using errcode='22023',message='Permissões ou vínculo inválidos';end if;
 -- A confirmed, nonanonymous account must be provisioned by the responsible administrator.
 if not exists(select 1 from auth.users u where u.id=target and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())) or exists(select 1 from exames_private.tutor_accounts ta where ta.auth_user_id=target) then raise exception using errcode='42501',message='Conta indisponível';end if;
 if prof is not null and not exists(select 1 from exames_private.professionals p where p.clinic_id=p_clinic and p.id=prof and (p.active or not enabled) and (p.auth_user_id is null or p.auth_user_id=target)) then raise exception using errcode='22023',message='Profissional indisponível';end if;
 select role into old_role from exames_private.memberships where clinic_id=p_clinic and auth_user_id=target;
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role,active) values(p_clinic,target,n,v_role,enabled)
 on conflict(clinic_id,auth_user_id) do update set display_name=excluded.display_name,role=excluded.role,active=excluded.active;
 update exames_private.professionals set auth_user_id=null where clinic_id=p_clinic and auth_user_id=target and id is distinct from prof;
 if prof is not null then update exames_private.professionals set auth_user_id=target where clinic_id=p_clinic and id=prof;end if;
 delete from exames_private.membership_permissions where clinic_id=p_clinic and auth_user_id=target;
 insert into exames_private.membership_permissions(clinic_id,auth_user_id,permission) select p_clinic,target,x from unnest(perms) x;
 update exames_private.clinics set staff_revision=v_revision+1 where id=p_clinic;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'membership',target,'membership_saved',jsonb_build_object('previous_role',old_role,'role',v_role,'active',enabled,'permissions',to_jsonb(perms),'professional_id',prof,'revision',v_revision+1));
 return jsonb_build_object('id',target,'revision',v_revision+1);
end $$;
create function exames_private.gateway_owner_context(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; tid uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(false);
 select ta.tutor_id into tid from exames_private.tutor_accounts ta join exames_private.clinics c on c.id=ta.clinic_id where ta.clinic_id=p_clinic and ta.auth_user_id=actor and ta.identity_state='verified' and ta.verified_at is not null and ta.revoked_at is null and c.active;
 if tid is null then raise exception using errcode='42501',message='Acesso negado';end if;
 select jsonb_build_object('clinic_name',c.name,'welcome',c.welcome,'support',c.support,'pets',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name) order by p.name,p.id),'[]'::jsonb) from exames_private.pets p where p.clinic_id=p_clinic and p.tutor_id=tid)) into result from exames_private.clinics c where c.id=p_clinic;
 return result;
end $$;
revoke all on function exames_private.gateway_members(uuid),exames_private.gateway_member_save(uuid,bigint,jsonb),exames_private.gateway_owner_context(uuid) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_members(uuid),exames_private.gateway_member_save(uuid,bigint,jsonb),exames_private.gateway_owner_context(uuid) to exames_gateway;
