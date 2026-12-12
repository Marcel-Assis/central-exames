-- Private invoker-only transaction layer. A trusted gateway must verify the JWT
-- and set request.jwt.claim.sub locally in the same transaction. No browser grants.
create function exames_private.require_staff(p_clinic uuid,p_permission text) returns uuid
language plpgsql security invoker set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or p_permission is null then raise exception using errcode='42501',message='Acesso negado'; end if;
 perform 1 from exames_private.clinics c join exames_private.memberships m on m.clinic_id=c.id
 join exames_private.membership_permissions mp on mp.clinic_id=m.clinic_id and mp.auth_user_id=m.auth_user_id
 where c.id=p_clinic and c.active and m.auth_user_id=actor and m.active and mp.permission=p_permission
 for share of c,m,mp;
 if not found then raise exception using errcode='42501',message='Acesso negado'; end if;
 return actor;
end $$;
create function exames_private.compute_due(p_start date,p_rule jsonb) returns date
language plpgsql immutable security invoker set search_path=pg_catalog as $$
declare d date:=p_start; n integer:=0; days integer:=(p_rule->>'days')::integer; business boolean:=(p_rule->>'business')::boolean;
begin
 if d is null or days is null or days not between 0 and 365 or business is null or jsonb_typeof(p_rule->'holidays') is distinct from 'array' then
 raise exception using errcode='22023',message='Regra inválida'; end if;
 if not business then return d+days; end if;
 while n<days loop
  d:=d+1;
  if extract(isodow from d)<6 and not ((p_rule->'holidays') ? to_char(d,'YYYY-MM-DD')) then n:=n+1; end if;
 end loop;
 return d;
end $$;
create function exames_private.register_batch(p_clinic uuid,p_key text,p_lookup bytea,p_cipher bytea,p_last2 text,p_key_version integer,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare actor uuid; today date; tid uuid; pid uuid; eid uuid; typ uuid; ts uuid[]; prof uuid; lab uuid; req uuid; ep uuid; el uuid;
 tutor_name text; pet_name text; realized boolean; confirmed boolean; h bytea; old_hash bytea; old_response jsonb; result jsonb:='[]'::jsonb;
 snap jsonb; holidays jsonb; days integer; business boolean; label text; due date; existing boolean;
begin
 actor:=exames_private.require_staff(p_clinic,'register');
 if p_key is null or length(p_key) not between 1 and 128 or p_lookup is null or octet_length(p_lookup)<>32 or p_cipher is null or octet_length(p_cipher) not between 30 and 2048 or p_last2 is null or p_last2 !~ '^[0-9]{2}$' or p_key_version is null or p_key_version<1 or jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='22023',message='Dados inválidos'; end if;
 if exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('tutor_name','pet_id','pet_name','types','responsible_professional_id','responsible_laboratory_id','requester_id','executor_professional_id','executor_laboratory_id','realized','confirm_duplicate')) then raise exception using errcode='22023',message='Campo inesperado'; end if;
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
 select (now() at time zone c.timezone)::date into today from exames_private.clinics c where c.id=p_clinic;
 if prof is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=prof and active for share; if not found then raise exception using errcode='22023',message='Responsável inválido'; end if; end if;
 if lab is not null then perform 1 from exames_private.laboratories where clinic_id=p_clinic and id=lab and active for share; if not found then raise exception using errcode='22023',message='Responsável inválido'; end if; end if;
 if req is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=req and active for share; if not found then raise exception using errcode='22023',message='Solicitante inválido'; end if; end if;
 if ep is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=ep and active for share; if not found then raise exception using errcode='22023',message='Executor inválido'; end if; end if;
 if el is not null then perform 1 from exames_private.laboratories where clinic_id=p_clinic and id=el and active for share; if not found then raise exception using errcode='22023',message='Executor inválido'; end if; end if;
 insert into exames_private.tutors(clinic_id,cpf_lookup,cpf_ciphertext,cpf_last2,cpf_key_version,name) values(p_clinic,p_lookup,p_cipher,p_last2,p_key_version,tutor_name) on conflict(clinic_id,cpf_lookup) do nothing returning id into tid;
 if tid is not null then
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action) values(p_clinic,actor,'tutor',tid,'registered');
 end if;
 -- Lock tutor first, then pet, to serialize duplicate checks and creation.
 select id into tid from exames_private.tutors where clinic_id=p_clinic and cpf_lookup=p_lookup for update;
 if pid is null then
  insert into exames_private.pets(clinic_id,tutor_id,name) values(p_clinic,tid,pet_name) returning id into pid;
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action) values(p_clinic,actor,'pet',pid,'registered');
 else
  perform 1 from exames_private.pets where clinic_id=p_clinic and id=pid and tutor_id=tid for update;
  if not found then raise exception using errcode='42501',message='Paciente indisponível'; end if;
 end if;
 select coalesce(jsonb_agg(to_char(day,'YYYY-MM-DD') order by day),'[]'::jsonb) into holidays from exames_private.clinic_calendar where clinic_id=p_clinic and day>=today;
 foreach typ in array ts loop
  select et.name,et.days,et.business_days into label,days,business from exames_private.exam_types et where et.clinic_id=p_clinic and et.id=typ and et.active for share;
  if not found then raise exception using errcode='22023',message='Tipo de exame indisponível'; end if;
  select coalesce(r.days,days),coalesce(r.business_days,business) into days,business from (select 1) q left join exames_private.exam_rules r on r.clinic_id=p_clinic and r.type_id=typ and r.professional_id is not distinct from prof and r.laboratory_id is not distinct from lab;
  select exists(select 1 from exames_private.exams e where e.clinic_id=p_clinic and e.pet_id=pid and e.type_id=typ and e.requested_on=today and e.stage<>'cancelled' and e.responsible_professional_id is not distinct from prof and e.responsible_laboratory_id is not distinct from lab) into existing;
  if existing and not confirmed then raise exception using errcode='23505',message='Possível duplicidade; confirme repetição intencional'; end if;
  snap:=jsonb_build_object('days',days,'business',business,'holidays',holidays,'type_name',label);
  due:=case when realized then exames_private.compute_due(today,snap) else null end;
  eid:=gen_random_uuid();
  insert into exames_private.exams(clinic_id,id,tutor_id,pet_id,type_id,protocol,requester_id,executor_professional_id,executor_laboratory_id,responsible_professional_id,responsible_laboratory_id,created_by,requested_on,performed_on,original_due_date,due_date,rule_snapshot,stage)
  values(p_clinic,eid,tid,pid,typ,'EX-'||replace(eid::text,'-',''),req,ep,el,prof,lab,actor,today,case when realized then today else null end,due,due,snap,case when realized then 'processing' else 'requested' end);
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,reason) values(p_clinic,actor,'exam',eid,'registered',case when existing then 'Repetição confirmada' else null end);
  result:=result||jsonb_build_array(jsonb_build_object('id',eid,'protocol','EX-'||replace(eid::text,'-',''),'due_date',due,'version',1));
 end loop;
 result:=jsonb_build_object('tutor_id',tid,'pet_id',pid,'exams',result);
 update exames_private.idempotency_keys set response_ref=result where clinic_id=p_clinic and actor_user_id=actor and key=p_key;
 return result;
end $$;
create function exames_private.change_exam(p_clinic uuid,p_exam uuid,p_expected bigint,p_command jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog as $$
declare actor uuid; e exames_private.exams%rowtype; today date; kind text; reason text; next_stage text; d date; prof uuid; lab uuid;
begin
 actor:=exames_private.require_staff(p_clinic,'manage');
 if jsonb_typeof(p_command) is distinct from 'object' or p_expected is null then raise exception using errcode='22023',message='Operação inválida'; end if;
 select * into e from exames_private.exams where clinic_id=p_clinic and id=p_exam for update;
 if not found then raise exception using errcode='42501',message='Exame indisponível'; end if;
 if e.version<>p_expected then raise exception using errcode='40001',message='Exame alterado; atualize a consulta'; end if;
 if e.stage in ('published','cancelled') then raise exception using errcode='22023',message='Etapa final'; end if;
 select (now() at time zone c.timezone)::date into today from exames_private.clinics c where c.id=p_clinic;
 kind:=p_command->>'kind'; reason:=nullif(trim(p_command->>'reason'),'');
 if kind is distinct from 'perform' and (reason is null or length(reason)>240) then raise exception using errcode='22023',message='Motivo obrigatório'; end if;
 case kind
 when 'perform' then
  d:=(p_command->>'date')::date;
  if e.performed_on is not null or d is null or d<e.requested_on or d>today then raise exception using errcode='22023',message='Data de realização inválida'; end if;
  e.performed_on:=d;e.due_date:=exames_private.compute_due(d,e.rule_snapshot);e.original_due_date:=e.due_date;e.stage:='processing';
 when 'stage' then
  next_stage:=p_command->>'stage';
  if next_stage is null or not ((e.stage='requested' and next_stage='waiting') or (e.stage='processing' and next_stage='review') or (e.stage='review' and next_stage='processing')) then raise exception using errcode='22023',message='Transição inválida'; end if;
  e.stage:=next_stage;
 when 'reschedule' then
  d:=(p_command->>'date')::date;
  if e.performed_on is null or d is null or d<e.performed_on then raise exception using errcode='22023',message='Prazo inválido'; end if; e.due_date:=d;
 when 'assign' then
  prof:=(p_command->>'professional_id')::uuid;lab:=(p_command->>'laboratory_id')::uuid;
  if num_nonnulls(prof,lab)<>1 then raise exception using errcode='22023',message='Responsável inválido'; end if;
  if prof is not null then perform 1 from exames_private.professionals where clinic_id=p_clinic and id=prof and active for share; if not found then raise exception using errcode='22023',message='Responsável inválido'; end if; end if;
  if lab is not null then perform 1 from exames_private.laboratories where clinic_id=p_clinic and id=lab and active for share; if not found then raise exception using errcode='22023',message='Responsável inválido'; end if; end if;
  e.responsible_professional_id:=prof;e.responsible_laboratory_id:=lab;
 when 'cancel' then e.stage:='cancelled';
 else raise exception using errcode='22023',message='Operação inválida';
 end case;
 update exames_private.exams set performed_on=e.performed_on,original_due_date=e.original_due_date,due_date=e.due_date,stage=e.stage,responsible_professional_id=e.responsible_professional_id,responsible_laboratory_id=e.responsible_laboratory_id,version=e.version+1,updated_at=now() where clinic_id=p_clinic and id=p_exam;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,reason,metadata) values(p_clinic,actor,'exam',p_exam,kind,case when kind='perform' then null else reason end,jsonb_build_object('version',e.version+1,'stage',e.stage,'due_date',e.due_date));
 return jsonb_build_object('id',p_exam,'version',e.version+1,'stage',e.stage,'due_date',e.due_date,'original_due_date',e.original_due_date);
end $$;
revoke all on all functions in schema exames_private from public, anon, authenticated, service_role;
