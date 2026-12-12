-- 7D/8A: private storage, no app-imposed PDF size limit.
alter table exames_private.report_versions drop constraint report_versions_bytes_check,
 add constraint report_versions_bytes_check check(bytes>0);
-- Immutable, random object IDs, with the exact clinic and exam namespace.
alter table exames_private.report_versions drop constraint report_versions_object_key_check,
 add constraint report_versions_object_key_check check(object_key=clinic_id::text||'/'||exam_id::text||'/'||id::text||'.pdf');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('central-exames-laudos','central-exames-laudos',false,null,array['application/pdf']);
create policy central_exames_deny_direct on storage.objects as restrictive
for all to anon,authenticated using (bucket_id <> 'central-exames-laudos')
with check (bucket_id <> 'central-exames-laudos');
create role exames_api_login nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls noreplication;
grant exames_gateway to exames_api_login with inherit false, set true;
-- No password or LOGIN until securely provisioned.
create function exames_private.gateway_report_stage(p_clinic uuid,p_exam uuid,p_expected bigint,p_checksum bytea,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; e exames_private.exams%rowtype; rid uuid:=gen_random_uuid(); v integer; k text;
begin
 actor:=exames_private.require_live_session(true);
 select * into e from exames_private.exams where clinic_id=p_clinic and id=p_exam for update;
 if not found then raise exception using errcode='42501',message='Exame indisponível'; end if;
 perform exames_private.require_staff(p_clinic,case when e.stage='published' then 'correct' else 'publish' end);
 if p_expected is null or e.version<>p_expected then raise exception using errcode='40001',message='Versão desatualizada'; end if;
 if e.stage not in ('processing','review','published') or p_checksum is null or octet_length(p_checksum)<>32 or p_bytes is null or p_bytes<=0 then raise exception using errcode='22023',message='Documento inválido'; end if;
 select coalesce(max(version_number),0)+1 into v from exames_private.report_versions where clinic_id=p_clinic and exam_id=p_exam;
 k:=p_clinic::text||'/'||p_exam::text||'/'||rid::text||'.pdf';
 insert into exames_private.report_versions(clinic_id,id,exam_id,version_number,object_key,checksum,bytes,created_by) values(p_clinic,rid,p_exam,v,k,p_checksum,p_bytes,actor);
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'exam',p_exam,'report_staged',jsonb_build_object('report_id',rid,'version',v));
 return jsonb_build_object('id',rid,'object_key',k,'version',v);
end $$;
-- Only callable by trusted server after actual byte/hash and independent scanner verification.
-- Do not expose as HTTP until scanner and Storage transport are configured.
create function exames_private.gateway_report_finalize(p_clinic uuid,p_exam uuid,p_expected bigint,p_report uuid,p_checksum bytea,p_bytes bigint,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; e exames_private.exams%rowtype; r exames_private.report_versions%rowtype; replacing boolean; reason text:=nullif(trim(p_reason),'');
begin
 actor:=exames_private.require_live_session(true);
 select * into e from exames_private.exams where clinic_id=p_clinic and id=p_exam for update;
 if not found then raise exception using errcode='42501',message='Exame indisponível'; end if;
 replacing:=e.stage='published';
 perform exames_private.require_staff(p_clinic,case when replacing then 'correct' else 'publish' end);
 if p_expected is null or e.version<>p_expected then raise exception using errcode='40001',message='Versão desatualizada'; end if;
 if e.stage not in ('processing','review','published') or (reason is not null and length(reason)>240) or (replacing and reason is null) then raise exception using errcode='22023',message='Publicação inválida'; end if;
 select * into r from exames_private.report_versions where clinic_id=p_clinic and exam_id=p_exam and id=p_report and state='staged' for update;
 if not found or r.created_by<>actor or r.checksum is distinct from p_checksum or r.bytes is distinct from p_bytes then raise exception using errcode='22023',message='Rascunho inválido'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='central-exames-laudos' and o.name=r.object_key and o.metadata->>'size'=r.bytes::text) then raise exception using errcode='22023',message='Arquivo não confirmado no armazenamento'; end if;
 if exists(select 1 from exames_private.report_versions v where v.clinic_id=p_clinic and v.exam_id=p_exam and v.version_number>r.version_number and v.state in ('published','withdrawn')) then raise exception using errcode='40001',message='Rascunho desatualizado'; end if;
 update exames_private.report_versions set state='withdrawn',withdrawn_at=now() where clinic_id=p_clinic and exam_id=p_exam and state='published';
 update exames_private.report_versions set state='published',published_at=now() where clinic_id=p_clinic and id=p_report;
 update exames_private.exams set stage='published',version=version+1,updated_at=now() where clinic_id=p_clinic and id=p_exam;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,reason,metadata) values(p_clinic,actor,'exam',p_exam,case when replacing then 'report_replaced' else 'report_published' end,reason,jsonb_build_object('report_id',p_report,'version',r.version_number));
 return jsonb_build_object('id',p_exam,'version',e.version+1,'report_version',r.version_number,'stage','published');
end $$;
create function exames_private.gateway_report_withdraw(p_clinic uuid,p_exam uuid,p_expected bigint,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; e exames_private.exams%rowtype; rid uuid; reason text:=nullif(trim(p_reason),'');
begin
 actor:=exames_private.require_live_session(true);
 perform exames_private.require_staff(p_clinic,'correct');
 select * into e from exames_private.exams where clinic_id=p_clinic and id=p_exam for update;
 if not found then raise exception using errcode='42501',message='Exame indisponível'; end if;
 if p_expected is null or e.version<>p_expected then raise exception using errcode='40001',message='Versão desatualizada'; end if;
 if e.stage<>'published' or reason is null or length(reason)>240 then raise exception using errcode='22023',message='Retirada inválida'; end if;
 update exames_private.report_versions set state='withdrawn',withdrawn_at=now() where clinic_id=p_clinic and exam_id=p_exam and state='published' returning id into rid;
 if rid is null then raise exception using errcode='22023',message='Laudo indisponível'; end if;
 update exames_private.exams set stage='review',version=version+1,updated_at=now() where clinic_id=p_clinic and id=p_exam;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,reason,metadata) values(p_clinic,actor,'exam',p_exam,'report_withdrawn',reason,jsonb_build_object('report_id',rid));
 return jsonb_build_object('id',p_exam,'version',e.version+1,'stage','review');
end $$;
create function exames_private.gateway_report_read(p_clinic uuid,p_exam uuid,p_report uuid,p_preview boolean,p_action text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; r exames_private.report_versions%rowtype;
begin
 if p_preview is null or p_action is null or p_action not in ('view','download','share') then raise exception using errcode='22023',message='Operação inválida'; end if;
 actor:=exames_private.require_live_session(p_preview);
 if p_preview then perform exames_private.require_staff(p_clinic,'preview'); end if;
 select rv.* into r from exames_private.report_versions rv join exames_private.exams e on (e.clinic_id,e.id)=(rv.clinic_id,rv.exam_id)
 join exames_private.clinics c on c.id=e.clinic_id
 where rv.clinic_id=p_clinic and rv.exam_id=p_exam and rv.id=p_report and rv.state='published' and e.stage='published' and c.active
 and (p_preview or exists(select 1 from exames_private.tutor_accounts ta where ta.clinic_id=e.clinic_id and ta.tutor_id=e.tutor_id and ta.auth_user_id=actor and ta.identity_state='verified' and ta.revoked_at is null));
 if not found then raise exception using errcode='42501',message='Documento indisponível'; end if;
 insert into exames_private.access_events(clinic_id,exam_id,report_version_id,actor_user_id,actor_kind,event_type) values(p_clinic,p_exam,p_report,actor,case when p_preview then 'staff_preview' else 'tutor' end,p_action);
 return jsonb_build_object('object_key',r.object_key,'checksum',encode(r.checksum,'hex'),'bytes',r.bytes,'version',r.version_number);
end $$;
revoke all on function exames_private.gateway_report_stage(uuid,uuid,bigint,bytea,bigint),exames_private.gateway_report_finalize(uuid,uuid,bigint,uuid,bytea,bigint,text),exames_private.gateway_report_withdraw(uuid,uuid,bigint,text),exames_private.gateway_report_read(uuid,uuid,uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_report_stage(uuid,uuid,bigint,bytea,bigint),exames_private.gateway_report_finalize(uuid,uuid,bigint,uuid,bytea,bigint,text),exames_private.gateway_report_withdraw(uuid,uuid,bigint,text),exames_private.gateway_report_read(uuid,uuid,uuid,boolean,text) to exames_gateway;
