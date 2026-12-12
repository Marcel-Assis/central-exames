-- 7C: private gateway boundary. No network login or public RPC.
create role exames_gateway nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls noreplication;
grant usage on schema exames_private to exames_gateway;
-- Privileged wrappers are private and grant no table access to the gateway role.
-- A trusted, future login must SET LOCAL ROLE and verified claim variables in a transaction.
create function exames_private.require_live_session(p_staff boolean) returns uuid
language plpgsql security invoker set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); sid uuid; assurance text:=current_setting('request.jwt.claim.aal',true);
begin
 begin sid:=nullif(current_setting('request.jwt.claim.session_id',true),'')::uuid;
 exception when invalid_text_representation then raise exception using errcode='42501',message='Sessão inválida'; end;
 if actor is null or sid is null or not exists(
 select 1 from auth.sessions s join auth.users u on u.id=s.user_id
 where s.id=sid and s.user_id=actor and (s.not_after is null or s.not_after>now())
 and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and (u.banned_until is null or u.banned_until<=now())
 and (not p_staff or (assurance='aal2' and s.aal::text='aal2'))
 ) then raise exception using errcode='42501',message='Sessão inválida'; end if;
 return actor;
end $$;
create function exames_private.gateway_register(p_clinic uuid,p_key text,p_lookup bytea,p_cipher bytea,p_last2 text,p_key_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform exames_private.require_live_session(true);
 return exames_private.register_batch(p_clinic,p_key,p_lookup,p_cipher,p_last2,p_key_version,p_payload);
end $$;
create function exames_private.gateway_change(p_clinic uuid,p_exam uuid,p_expected bigint,p_command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform exames_private.require_live_session(true);
 return exames_private.change_exam(p_clinic,p_exam,p_expected,p_command);
end $$;
create function exames_private.gateway_staff_list(p_clinic uuid,p_protocol text,p_lookup bytea,p_stage text,p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);
 if not exists(select 1 from exames_private.memberships m join exames_private.clinics c on c.id=m.clinic_id where m.clinic_id=p_clinic and m.auth_user_id=actor and m.active and c.active) then raise exception using errcode='42501',message='Acesso negado'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000 or length(p_protocol)>64 or (p_lookup is not null and octet_length(p_lookup)<>32) or (p_stage is not null and p_stage not in ('requested','waiting','processing','review','published','cancelled')) then raise exception using errcode='22023',message='Filtro inválido'; end if;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
 select e.id,e.protocol,e.pet_id,e.tutor_id,p.name as pet_name,t.name as tutor_name,t.cpf_last2,
 coalesce(e.rule_snapshot->>'type_name',et.name) as exam_name,e.stage,e.requested_on,e.performed_on,e.due_date,e.original_due_date,e.version,
 coalesce(pr.name,l.name) as responsible
 from exames_private.exams e
 join exames_private.pets p on (p.clinic_id,p.id)=(e.clinic_id,e.pet_id)
 join exames_private.tutors t on (t.clinic_id,t.id)=(e.clinic_id,e.tutor_id)
 join exames_private.exam_types et on (et.clinic_id,et.id)=(e.clinic_id,e.type_id)
 left join exames_private.professionals pr on (pr.clinic_id,pr.id)=(e.clinic_id,e.responsible_professional_id)
 left join exames_private.laboratories l on (l.clinic_id,l.id)=(e.clinic_id,e.responsible_laboratory_id)
 where e.clinic_id=p_clinic and (p_protocol is null or e.protocol=p_protocol) and (p_lookup is null or t.cpf_lookup=p_lookup) and (p_stage is null or e.stage=p_stage)
 order by case when e.stage in ('published','cancelled') then 2 when e.due_date is null then 1 else 0 end,e.due_date nulls last,e.id
 limit p_limit offset p_offset
 ) q;
 return result;
end $$;
create function exames_private.gateway_owner_list(p_clinic uuid,p_pet uuid,p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; tid uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(false);
 select ta.tutor_id into tid from exames_private.tutor_accounts ta join exames_private.clinics c on c.id=ta.clinic_id where ta.clinic_id=p_clinic and ta.auth_user_id=actor and ta.identity_state='verified' and ta.verified_at is not null and ta.revoked_at is null and c.active;
 if tid is null then raise exception using errcode='42501',message='Acesso negado'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000 then raise exception using errcode='22023',message='Filtro inválido'; end if;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
 select e.id,e.protocol,p.id as pet_id,p.name as pet_name,coalesce(e.rule_snapshot->>'type_name',et.name) as exam_name,e.stage,e.requested_on,e.due_date,
 case when e.stage='published' then rv.version_number else null end as report_version,
 (e.stage='published' and rv.id is not null) as report_available
 from exames_private.exams e
 join exames_private.pets p on (p.clinic_id,p.id)=(e.clinic_id,e.pet_id)
 join exames_private.exam_types et on (et.clinic_id,et.id)=(e.clinic_id,e.type_id)
 left join exames_private.report_versions rv on (rv.clinic_id,rv.exam_id)=(e.clinic_id,e.id) and rv.state='published'
 where e.clinic_id=p_clinic and e.tutor_id=tid and (p_pet is null or e.pet_id=p_pet)
 order by e.requested_on desc,e.id limit p_limit offset p_offset
 ) q;
 return result;
end $$;
revoke all on all functions in schema exames_private from public,anon,authenticated,service_role,exames_gateway;
grant execute on function exames_private.gateway_register(uuid,text,bytea,bytea,text,integer,jsonb) to exames_gateway;
grant execute on function exames_private.gateway_change(uuid,uuid,bigint,jsonb) to exames_gateway;
grant execute on function exames_private.gateway_staff_list(uuid,text,bytea,text,integer,integer) to exames_gateway;
grant execute on function exames_private.gateway_owner_list(uuid,uuid,integer,integer) to exames_gateway;
