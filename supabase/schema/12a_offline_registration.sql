create or replace function exames_private.register_batch(p_clinic uuid,p_key text,p_lookup bytea,p_cipher bytea,p_last2 text,p_key_version integer,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare actor uuid; today date; synced_on date; newly_created boolean; tid uuid; pid uuid; eid uuid; typ uuid; ts uuid[]; prof uuid; lab uuid; req uuid; ep uuid; el uuid;
 tutor_name text; pet_name text; realized boolean; confirmed boolean; h bytea; old_hash bytea; old_response jsonb; result jsonb:='[]'::jsonb;
 snap jsonb; holidays jsonb; v_days integer; business boolean; label text; due date; existing boolean;
begin
 actor:=exames_private.require_staff(p_clinic,'register');
 if p_key is null or length(p_key) not between 1 and 128 or p_lookup is null or octet_length(p_lookup)<>32 or p_cipher is null or octet_length(p_cipher) not between 30 and 2048 or p_last2 is null or p_last2 !~ '^[0-9]{2}$' or p_key_version is null or p_key_version<1 or jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='22023',message='Dados inválidos'; end if;
 if exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('tutor_name','pet_id','pet_name','types','responsible_professional_id','responsible_laboratory_id','requester_id','executor_professional_id','executor_laboratory_id','realized','confirm_duplicate','recorded_on','expect_new_tutor')) then raise exception using errcode='22023',message='Campo inesperado'; end if;
 tutor_name:=nullif(trim(p_payload->>'tutor_name'),''); pet_name:=nullif(trim(p_payload->>'pet_name'),'');
 pid:=(p_payload->>'pet_id')::uuid; prof:=(p_payload->>'responsible_professional_id')::uuid;lab:=(p_payload->>'responsible_laboratory_id')::uuid;
 req:=(p_payload->>'requester_id')::uuid;ep:=(p_payload->>'executor_professional_id')::uuid;el:=(p_payload->>'executor_laboratory_id')::uuid;
 realized:=(p_payload->>'realized')::boolean; confirmed:=coalesce((p_payload->>'confirm_duplicate')::boolean,false);
 if jsonb_typeof(p_payload->'types') is distinct from 'array' then raise exception using errcode='22023',message='Tipos inválidos'; end if;
 select array_agg(value::uuid) into ts from jsonb_array_elements_text(p_payload->'types');
 if coalesce(cardinality(ts),0) not between 1 and 20 or array_position(ts,null) is not null or cardinality(ts)<>(select count(distinct x) from unnest(ts) x)
 or num_nonnulls(prof,lab)<>1 or num_nonnulls(ep,el)>1 or realized is null or length(tutor_name)>120
 or (pid is null and (pet_name is null or length(pet_name)>80)) or (pid is not null and pet_name is not null) then raise exception using errcode='22023',message='Dados do exame inválidos'; end if;
 -- Stable fingerprint excludes randomized ciphertext; trusted gateway supplies validated CPF envelope.
 h:=sha256(convert_to(jsonb_build_object('lookup',encode(p_lookup,'hex'),'payload',p_payload)::text,'UTF8'));
 insert into exames_private.idempotency_keys(clinic_id,actor_user_id,key,request_hash) values(p_clinic,actor,p_key,h) on conflict do nothing;
 select request_hash,response_ref into old_hash,old_response from exames_private.idempotency_keys where clinic_id=p_clinic and actor_user_id=actor and key=p_key for update;
 if old_hash<>h then raise exception using errcode='23505',message='Chave de operação reutilizada com dados diferentes'; end if;
 if old_response is not null then return old_response; end if;
 select (now() at time zone c.timezone)::date into synced_on from exames_private.clinics c where c.id=p_clinic;
 today:=coalesce((p_payload->>'recorded_on')::date,synced_on);
 if not isfinite(today) or today>synced_on or today<synced_on-30 then raise exception using errcode='22023',message='Data de lançamento requer revisão';end if;
 if p_payload ? 'expect_new_tutor' and jsonb_typeof(p_payload->'expect_new_tutor') is distinct from 'boolean' then raise exception using errcode='22023',message='Dados inválidos';end if;
 if prof is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=prof and active for share; if not found then raise exception using errcode='22023',message='Responsável inválido'; end if; end if;
 if lab is not null then perform 1 from exames_private.laboratories where clinic_id=p_clinic and id=lab and active for share; if not found then raise exception using errcode='22023',message='Responsável inválido'; end if; end if;
 if req is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=req and active for share; if not found then raise exception using errcode='22023',message='Solicitante inválido'; end if; end if;
 if ep is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=ep and active for share; if not found then raise exception using errcode='22023',message='Executor inválido'; end if; end if;
 if el is not null then perform 1 from exames_private.laboratories where clinic_id=p_clinic and id=el and active for share; if not found then raise exception using errcode='22023',message='Executor inválido'; end if; end if;
 insert into exames_private.tutors(clinic_id,cpf_lookup,cpf_ciphertext,cpf_last2,cpf_key_version,name) values(p_clinic,p_lookup,p_cipher,p_last2,p_key_version,tutor_name) on conflict(clinic_id,cpf_lookup) do nothing returning id into tid;
 newly_created:=tid is not null;
 if tid is not null then
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action) values(p_clinic,actor,'tutor',tid,'registered');
 end if;
 -- Lock tutor first, then pet, to serialize duplicate checks and creation.
 select id into tid from exames_private.tutors where clinic_id=p_clinic and cpf_lookup=p_lookup for update;
 if coalesce((p_payload->>'expect_new_tutor')::boolean,false) and not newly_created then raise exception using errcode='40001',message='CPF já cadastrado; conferir paciente';end if;
 if pid is null then
  insert into exames_private.pets(clinic_id,tutor_id,name) values(p_clinic,tid,pet_name) returning id into pid;
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action) values(p_clinic,actor,'pet',pid,'registered');
 else
  perform 1 from exames_private.pets where clinic_id=p_clinic and id=pid and tutor_id=tid for update;
  if not found then raise exception using errcode='42501',message='Paciente indisponível'; end if;
 end if;
 select coalesce(jsonb_agg(to_char(day,'YYYY-MM-DD') order by day),'[]'::jsonb) into holidays from exames_private.clinic_calendar where clinic_id=p_clinic and day>=today;
 foreach typ in array ts loop
  select et.name,et.days,et.business_days into label,v_days,business from exames_private.exam_types et where et.clinic_id=p_clinic and et.id=typ and et.active for share;
  if not found then raise exception using errcode='22023',message='Tipo de exame indisponível'; end if;
  select coalesce(r.days,v_days),coalesce(r.business_days,business) into v_days,business from (select 1) q left join exames_private.exam_rules r on r.clinic_id=p_clinic and r.type_id=typ and r.professional_id is not distinct from prof and r.laboratory_id is not distinct from lab;
  select exists(select 1 from exames_private.exams e where e.clinic_id=p_clinic and e.pet_id=pid and e.type_id=typ and e.requested_on=today and e.stage<>'cancelled' and e.responsible_professional_id is not distinct from prof and e.responsible_laboratory_id is not distinct from lab) into existing;
  if existing and not confirmed then raise exception using errcode='23505',message='Possível duplicidade; confirme repetição intencional'; end if;
  snap:=jsonb_build_object('days',v_days,'business',business,'holidays',holidays,'type_name',label);
  due:=case when realized then exames_private.compute_due(today,snap) else null end;
  eid:=gen_random_uuid();
  insert into exames_private.exams(clinic_id,id,tutor_id,pet_id,type_id,protocol,requester_id,executor_professional_id,executor_laboratory_id,responsible_professional_id,responsible_laboratory_id,created_by,requested_on,performed_on,original_due_date,due_date,rule_snapshot,stage)
  values(p_clinic,eid,tid,pid,typ,'EX-'||replace(eid::text,'-',''),req,ep,el,prof,lab,actor,today,case when realized then today else null end,due,due,snap,case when realized then 'processing' else 'requested' end);
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,reason,metadata) values(p_clinic,actor,'exam',eid,'registered',case when existing then 'Repetição confirmada' else null end,jsonb_build_object('recorded_on',today,'synced_on',synced_on));
  result:=result||jsonb_build_array(jsonb_build_object('id',eid,'protocol','EX-'||replace(eid::text,'-',''),'due_date',due,'version',1));
 end loop;
 result:=jsonb_build_object('tutor_id',tid,'pet_id',pid,'exams',result);
 update exames_private.idempotency_keys set response_ref=result where clinic_id=p_clinic and actor_user_id=actor and key=p_key;
 return result;
end $$;
