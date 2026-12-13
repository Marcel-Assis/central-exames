-- Configuration changes do not recalculate existing exam snapshots.
alter table exames_private.clinics add column catalog_revision bigint not null default 1 check(catalog_revision>0);
create function exames_private.gateway_catalog(p_clinic uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);
 perform exames_private.require_staff(p_clinic,'catalog');
 select jsonb_build_object('revision',c.catalog_revision,
 'types',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'days',days,'business_days',business_days,'active',active) order by name,id),'[]'::jsonb) from exames_private.exam_types where clinic_id=p_clinic),
 'professionals',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active) order by name,id),'[]'::jsonb) from exames_private.professionals where clinic_id=p_clinic),
 'laboratories',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active) order by name,id),'[]'::jsonb) from exames_private.laboratories where clinic_id=p_clinic),
 'rules',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'type_id',type_id,'professional_id',professional_id,'laboratory_id',laboratory_id,'days',days,'business_days',business_days) order by id),'[]'::jsonb) from exames_private.exam_rules where clinic_id=p_clinic),
 'calendar',(select coalesce(jsonb_agg(jsonb_build_object('day',day,'description',description) order by day),'[]'::jsonb) from exames_private.clinic_calendar where clinic_id=p_clinic))
 into result from exames_private.clinics c where c.id=p_clinic;
 return result;
end $$;
create function exames_private.gateway_catalog_save(p_clinic uuid,p_expected bigint,p_command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; revision bigint; k text; rid uuid; n text; enabled boolean; v_days integer; business boolean; typ uuid; prof uuid; lab uuid; d date; entity uuid; action text;
begin
 actor:=exames_private.require_live_session(true);
 -- Serialize configuration edits. Lock clinic before authorization's shared locks.
 select catalog_revision into revision from exames_private.clinics where id=p_clinic and active for update;
 if not found then raise exception using errcode='42501',message='Acesso negado';end if;
 perform exames_private.require_staff(p_clinic,'catalog');
 if p_expected is null or p_expected<>revision then raise exception using errcode='40001',message='Configuração desatualizada';end if;
 if jsonb_typeof(p_command) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_command) x where x not in ('kind','id','name','active','days','business_days','type_id','professional_id','laboratory_id','day','description')) then raise exception using errcode='22023',message='Configuração inválida';end if;
 k:=p_command->>'kind';rid:=(p_command->>'id')::uuid;n:=nullif(trim(p_command->>'name'),'');enabled:=(p_command->>'active')::boolean;v_days:=(p_command->>'days')::integer;business:=(p_command->>'business_days')::boolean;
 if k in ('type','professional','laboratory') then
 if n is null or enabled is null or length(n)>(case when k='type' then 120 else 100 end) then raise exception using errcode='22023',message='Cadastro inválido';end if;
 if k='type' then
 if v_days is null or v_days not between 0 and 365 or business is null then raise exception using errcode='22023',message='Prazo inválido';end if;
 if rid is null then insert into exames_private.exam_types(clinic_id,name,days,business_days,active) values(p_clinic,n,v_days,business,enabled) returning id into entity;
 else update exames_private.exam_types set name=n,days=v_days,business_days=business,active=enabled where clinic_id=p_clinic and id=rid returning id into entity;end if;
 elsif k='professional' then
 if rid is not null and not enabled and exists(select 1 from exames_private.professionals p join exames_private.memberships m on (m.clinic_id,m.auth_user_id)=(p.clinic_id,p.auth_user_id) where p.clinic_id=p_clinic and p.id=rid and m.active) then raise exception using errcode='22023',message='Profissional vinculado a funcionário ativo';end if;
 if rid is null then insert into exames_private.professionals(clinic_id,name,active) values(p_clinic,n,enabled) returning id into entity;
 else update exames_private.professionals set name=n,active=enabled where clinic_id=p_clinic and id=rid returning id into entity;end if;
 else
 if rid is null then insert into exames_private.laboratories(clinic_id,name,active) values(p_clinic,n,enabled) returning id into entity;
 else update exames_private.laboratories set name=n,active=enabled where clinic_id=p_clinic and id=rid returning id into entity;end if;
 end if;
 action:=case when rid is null then 'catalog_created' else 'catalog_updated' end;
 elsif k='rule' then
 typ:=(p_command->>'type_id')::uuid;prof:=(p_command->>'professional_id')::uuid;lab:=(p_command->>'laboratory_id')::uuid;
 if num_nonnulls(prof,lab)<>1 or v_days is null or v_days not between 0 and 365 or business is null or not exists(select 1 from exames_private.exam_types where clinic_id=p_clinic and id=typ and active) or (prof is not null and not exists(select 1 from exames_private.professionals where clinic_id=p_clinic and id=prof and active)) or (lab is not null and not exists(select 1 from exames_private.laboratories where clinic_id=p_clinic and id=lab and active)) then raise exception using errcode='22023',message='Regra inválida';end if;
 if rid is null then insert into exames_private.exam_rules(clinic_id,type_id,professional_id,laboratory_id,days,business_days) values(p_clinic,typ,prof,lab,v_days,business) returning id into entity;
 else update exames_private.exam_rules set type_id=typ,professional_id=prof,laboratory_id=lab,days=v_days,business_days=business where clinic_id=p_clinic and id=rid returning id into entity;end if;
 action:='rule_saved';
 elsif k='rule_remove' then
 delete from exames_private.exam_rules where clinic_id=p_clinic and id=rid returning id into entity;action:='rule_removed';
 elsif k in ('holiday','holiday_remove') then
 d:=(p_command->>'day')::date;n:=coalesce(trim(p_command->>'description'),'');
 if d is null or not isfinite(d) or length(n)>120 then raise exception using errcode='22023',message='Data inválida';end if;
 if k='holiday' then insert into exames_private.clinic_calendar(clinic_id,day,description) values(p_clinic,d,n) on conflict(clinic_id,day) do update set description=excluded.description;
 else delete from exames_private.clinic_calendar where clinic_id=p_clinic and day=d;if not found then raise exception using errcode='22023',message='Data indisponível';end if;end if;
 entity:=p_clinic;action:=k;
 else raise exception using errcode='22023',message='Operação inválida';end if;
 if entity is null then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 update exames_private.clinics set catalog_revision=revision+1 where id=p_clinic;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,k,entity,action,jsonb_build_object('catalog_revision',revision+1,'day',d));
 return jsonb_build_object('id',entity,'revision',revision+1);
end $$;
revoke all on function exames_private.gateway_catalog(uuid),exames_private.gateway_catalog_save(uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_catalog(uuid),exames_private.gateway_catalog_save(uuid,bigint,jsonb) to exames_gateway;
