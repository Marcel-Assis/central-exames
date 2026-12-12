-- Authorized projections and upload preflight; no grants to browser.
create function exames_private.gateway_context(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; m exames_private.memberships%rowtype; result jsonb;
begin
 actor:=exames_private.require_live_session(true);
 select a.* into m from exames_private.memberships a join exames_private.clinics c on c.id=a.clinic_id
 where a.clinic_id=p_clinic and a.auth_user_id=actor and a.active and c.active;
 if not found then raise exception using errcode='42501',message='Acesso negado'; end if;
 select jsonb_build_object(
 'clinic',jsonb_build_object('id',c.id,'name',c.name,'timezone',c.timezone),
 'staff',jsonb_build_object('name',m.display_name,'role',m.role,'permissions',(select coalesce(jsonb_agg(permission order by permission),'[]'::jsonb) from exames_private.membership_permissions where clinic_id=p_clinic and auth_user_id=actor)),
 'types',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'days',days,'business_days',business_days) order by name,id),'[]'::jsonb) from exames_private.exam_types where clinic_id=p_clinic and active),
 'professionals',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'mine',coalesce(auth_user_id=actor,false)) order by name,id),'[]'::jsonb) from exames_private.professionals where clinic_id=p_clinic and active),
 'laboratories',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id),'[]'::jsonb) from exames_private.laboratories where clinic_id=p_clinic and active)
 ) into result from exames_private.clinics c where c.id=p_clinic;
 return result;
end $$;
create function exames_private.gateway_lookup(p_clinic uuid,p_lookup bytea) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; t exames_private.tutors%rowtype;
begin
 actor:=exames_private.require_live_session(true);
 perform exames_private.require_staff(p_clinic,'register');
 if p_lookup is null or octet_length(p_lookup)<>32 then raise exception using errcode='22023',message='Filtro inválido';end if;
 select * into t from exames_private.tutors where clinic_id=p_clinic and cpf_lookup=p_lookup;
 if not found then return jsonb_build_object('found',false,'pets','[]'::jsonb);end if;
 return jsonb_build_object('found',true,'tutor',jsonb_build_object('id',t.id,'name',t.name,'cpf_last2',t.cpf_last2),
 'pets',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'species',species,'breed',breed) order by name,id),'[]'::jsonb) from exames_private.pets where clinic_id=p_clinic and tutor_id=t.id));
end $$;
create function exames_private.gateway_report_preflight(p_clinic uuid,p_exam uuid,p_expected bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; e exames_private.exams%rowtype;
begin
 actor:=exames_private.require_live_session(true);
 select * into e from exames_private.exams where clinic_id=p_clinic and id=p_exam;
 if not found then raise exception using errcode='42501',message='Exame indisponível';end if;
 perform exames_private.require_staff(p_clinic,case when e.stage='published' then 'correct' else 'publish' end);
 if p_expected is null or e.version<>p_expected then raise exception using errcode='40001',message='Versão desatualizada';end if;
 if e.stage not in ('processing','review','published') then raise exception using errcode='22023',message='Exame indisponível';end if;
 return jsonb_build_object('replace',e.stage='published');
end $$;
revoke all on function exames_private.gateway_context(uuid),exames_private.gateway_lookup(uuid,bytea),exames_private.gateway_report_preflight(uuid,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_context(uuid),exames_private.gateway_lookup(uuid,bytea),exames_private.gateway_report_preflight(uuid,uuid,bigint) to exames_gateway;
create or replace function exames_private.gateway_staff_list(p_clinic uuid,p_protocol text,p_lookup bytea,p_stage text,p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);
 if not exists(select 1 from exames_private.memberships m join exames_private.clinics c on c.id=m.clinic_id where m.clinic_id=p_clinic and m.auth_user_id=actor and m.active and c.active) then raise exception using errcode='42501',message='Acesso negado'; end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000 or length(p_protocol)>64 or (p_lookup is not null and octet_length(p_lookup)<>32) or (p_stage is not null and p_stage not in ('requested','waiting','processing','review','published','cancelled')) then raise exception using errcode='22023',message='Filtro inválido'; end if;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
 select e.id,e.protocol,e.pet_id,e.tutor_id,p.name as pet_name,t.name as tutor_name,t.cpf_last2,
 coalesce(e.rule_snapshot->>'type_name',et.name) as exam_name,e.stage,e.requested_on,e.performed_on,e.due_date,e.original_due_date,e.version,
 coalesce(pr.name,l.name) as responsible, case when e.stage='published' then rv.id end as report_id, case when e.stage='published' then rv.version_number end as report_version
 from exames_private.exams e
 join exames_private.pets p on (p.clinic_id,p.id)=(e.clinic_id,e.pet_id)
 join exames_private.tutors t on (t.clinic_id,t.id)=(e.clinic_id,e.tutor_id)
 join exames_private.exam_types et on (et.clinic_id,et.id)=(e.clinic_id,e.type_id)
 left join exames_private.professionals pr on (pr.clinic_id,pr.id)=(e.clinic_id,e.responsible_professional_id)
 left join exames_private.laboratories l on (l.clinic_id,l.id)=(e.clinic_id,e.responsible_laboratory_id)
 left join exames_private.report_versions rv on (rv.clinic_id,rv.exam_id)=(e.clinic_id,e.id) and rv.state='published'
 where e.clinic_id=p_clinic and (p_protocol is null or e.protocol=p_protocol) and (p_lookup is null or t.cpf_lookup=p_lookup) and (p_stage is null or e.stage=p_stage)
 order by case when e.stage in ('published','cancelled') then 2 when e.due_date is null then 1 else 0 end,e.due_date nulls last,e.id
 limit p_limit offset p_offset
 ) q;
 return result;
end $$;
create or replace function exames_private.gateway_owner_list(p_clinic uuid,p_pet uuid,p_limit integer,p_offset integer)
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
 case when e.stage='published' then rv.id else null end as report_id,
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
