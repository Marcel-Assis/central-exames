-- Global filtered queue, metrics across all matching rows, no client table access.
create function exames_private.gateway_queue(p_clinic uuid,p_lookup bytea,p_filters jsonb,p_limit integer,p_offset integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; today date; result jsonb; f_tutor text; f_pet text; f_protocol text; f_stage text; f_urgency text; f_from date; f_to date; f_responsible uuid;
begin
 actor:=exames_private.require_live_session(true);
 select (now() at time zone c.timezone)::date into today from exames_private.clinics c join exames_private.memberships m on m.clinic_id=c.id where c.id=p_clinic and c.active and m.auth_user_id=actor and m.active;
 if not found then raise exception using errcode='42501',message='Acesso negado';end if;
 if jsonb_typeof(p_filters) is distinct from 'object' or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000 or (p_lookup is not null and octet_length(p_lookup)<>32) then raise exception using errcode='22023',message='Filtro inválido';end if;
 if exists(select 1 from jsonb_object_keys(p_filters) k where k not in ('tutor','pet','protocol','stage','urgency','from','to','responsible')) then raise exception using errcode='22023',message='Filtro inválido';end if;
 f_tutor:=nullif(trim(p_filters->>'tutor'),'');f_pet:=nullif(trim(p_filters->>'pet'),'');f_protocol:=nullif(trim(p_filters->>'protocol'),'');f_stage:=nullif(p_filters->>'stage','');f_urgency:=nullif(p_filters->>'urgency','');f_from:=(p_filters->>'from')::date;f_to:=(p_filters->>'to')::date;f_responsible:=(p_filters->>'responsible')::uuid;
 if length(f_tutor)>120 or length(f_pet)>80 or length(f_protocol)>64 or f_from>f_to or (f_stage is not null and f_stage not in ('requested','waiting','processing','review','published','cancelled')) or (f_urgency is not null and f_urgency not in ('late','today','pending','waiting','published','cancelled')) then raise exception using errcode='22023',message='Filtro inválido';end if;
 with matched as (
 select e.id,e.protocol,e.pet_id,e.tutor_id,p.name as pet_name,t.name as tutor_name,t.cpf_last2,
 coalesce(e.rule_snapshot->>'type_name',et.name) as exam_name,e.stage,e.requested_on,e.performed_on,e.due_date,e.original_due_date,e.version,coalesce(pr.name,l.name) as responsible,
 case when e.stage='published' then rv.id end as report_id,case when e.stage='published' then rv.version_number end as report_version,
 case when e.stage in ('published','cancelled') then e.stage when e.due_date is null then 'waiting' when e.due_date<today then 'late' when e.due_date=today then 'today' else 'pending' end as urgency
 from exames_private.exams e
 join exames_private.pets p on (p.clinic_id,p.id)=(e.clinic_id,e.pet_id)
 join exames_private.tutors t on (t.clinic_id,t.id)=(e.clinic_id,e.tutor_id)
 join exames_private.exam_types et on (et.clinic_id,et.id)=(e.clinic_id,e.type_id)
 left join exames_private.professionals pr on (pr.clinic_id,pr.id)=(e.clinic_id,e.responsible_professional_id)
 left join exames_private.laboratories l on (l.clinic_id,l.id)=(e.clinic_id,e.responsible_laboratory_id)
 left join exames_private.report_versions rv on (rv.clinic_id,rv.exam_id)=(e.clinic_id,e.id) and rv.state='published'
 where e.clinic_id=p_clinic and (p_lookup is null or t.cpf_lookup=p_lookup)
 and (f_tutor is null or strpos(lower(coalesce(t.name,'')),lower(f_tutor))>0)
 and (f_pet is null or strpos(lower(p.name),lower(f_pet))>0)
 and (f_protocol is null or strpos(lower(e.protocol),lower(f_protocol))>0)
 and (f_stage is null or e.stage=f_stage) and (f_from is null or e.requested_on>=f_from) and (f_to is null or e.requested_on<=f_to)
 and (f_responsible is null or e.responsible_professional_id=f_responsible or e.responsible_laboratory_id=f_responsible)
 ), filtered as (select * from matched where f_urgency is null or urgency=f_urgency), page as (
 select * from filtered order by case urgency when 'late' then 0 when 'today' then 1 when 'pending' then 2 when 'waiting' then 3 when 'published' then 4 else 5 end,due_date nulls last,id limit p_limit offset p_offset
 )
 select jsonb_build_object('rows',(select coalesce(jsonb_agg(to_jsonb(page)),'[]'::jsonb) from page),
 'total',(select count(*) from filtered),
 'counts',(select jsonb_build_object('late',count(*) filter(where urgency='late'),'today',count(*) filter(where urgency='today'),'pending',count(*) filter(where urgency='pending'),'waiting',count(*) filter(where urgency='waiting'),'published',count(*) filter(where urgency='published'),'cancelled',count(*) filter(where urgency='cancelled')) from matched),
 'today',today) into result;
 return result;
end $$;
create function exames_private.gateway_record(p_clinic uuid,p_tutor uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; t exames_private.tutors%rowtype;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 select * into t from exames_private.tutors where clinic_id=p_clinic and id=p_tutor;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 return jsonb_build_object('id',t.id,'name',t.name,'cpf_last2',t.cpf_last2,'version',t.version,'pets',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'species',species,'breed',breed,'version',version) order by name,id),'[]'::jsonb) from exames_private.pets where clinic_id=p_clinic and tutor_id=t.id));
end $$;
create function exames_private.gateway_record_update(p_clinic uuid,p_tutor uuid,p_pet uuid,p_expected bigint,p_data jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; v bigint; n text; sp text; br text;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if jsonb_typeof(p_data) is distinct from 'object' or p_expected is null or p_expected<1 then raise exception using errcode='22023',message='Cadastro inválido';end if;
 n:=nullif(trim(p_data->>'name'),'');sp:=nullif(trim(p_data->>'species'),'');br:=nullif(trim(p_data->>'breed'),'');
 if p_pet is null then
 if exists(select 1 from jsonb_object_keys(p_data) k where k<>'name') or not (p_data ? 'name') or length(n)>120 then raise exception using errcode='22023',message='Cadastro inválido';end if;
 update exames_private.tutors set name=n,version=version+1,updated_at=now() where clinic_id=p_clinic and id=p_tutor and version=p_expected returning version into v;
 else
 if exists(select 1 from jsonb_object_keys(p_data) k where k not in ('name','species','breed')) or n is null or length(n)>80 or length(sp)>50 or length(br)>80 then raise exception using errcode='22023',message='Cadastro inválido';end if;
 update exames_private.pets set name=n,species=sp,breed=br,version=version+1,updated_at=now() where clinic_id=p_clinic and tutor_id=p_tutor and id=p_pet and version=p_expected returning version into v;
 end if;
 if v is null then raise exception using errcode='40001',message='Cadastro indisponível ou desatualizado';end if;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,case when p_pet is null then 'tutor' else 'pet' end,coalesce(p_pet,p_tutor),'record_updated',jsonb_build_object('version',v));
 return jsonb_build_object('version',v);
end $$;
revoke all on function exames_private.gateway_queue(uuid,bytea,jsonb,integer,integer),exames_private.gateway_record(uuid,uuid),exames_private.gateway_record_update(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_queue(uuid,bytea,jsonb,integer,integer),exames_private.gateway_record(uuid,uuid),exames_private.gateway_record_update(uuid,uuid,uuid,bigint,jsonb) to exames_gateway;
