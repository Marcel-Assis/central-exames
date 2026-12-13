-- Homologation: CPF+CPF is only the provisional broker credential.
-- The Auth password is changed only after a separate valid identity proof.
alter table exames_private.owner_proofs add column activation_started_at timestamptz,add column activation_finished_at timestamptz;
alter table exames_private.tutor_accounts add column session_floor timestamptz;
create function exames_private.owner_activation_target(p_clinic uuid,p_lookup bytea,p_purpose text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 if p_lookup is null or octet_length(p_lookup)<>32 then return null;end if;
 select jsonb_build_object('id',u.id,'tutor_id',t.id) into result
 from exames_private.tutors t join exames_private.clinics c on c.id=t.clinic_id
 join exames_private.tutor_accounts a on (a.clinic_id,a.tutor_id)=(t.clinic_id,t.id)
 join exames_private.owner_provision_jobs j on (j.clinic_id,j.tutor_id)=(t.clinic_id,t.id)
 join auth.users u on u.id=a.auth_user_id
 where t.clinic_id=p_clinic and t.cpf_lookup=p_lookup and c.active
 and ((p_purpose='activate' and a.identity_state='pending') or (p_purpose='recover' and a.identity_state='revoked'))
 and not exists(select 1 from exames_private.tutor_accounts other where other.auth_user_id=u.id and (other.clinic_id,other.tutor_id)<>(a.clinic_id,a.tutor_id))
 and j.linked_at is not null and u.email='tutor-'||j.id::text||'@central-exames.invalid'
 and u.raw_app_meta_data->>'exames_provision_job'=j.id::text
 and u.raw_app_meta_data->>'exames_kind'='tutor_pending'
 and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and (u.banned_until is null or u.banned_until<=now())
 and not exists(select 1 from exames_private.memberships where auth_user_id=u.id);
 return result;
end $$;
create or replace function exames_private.gateway_owner_proof_issue(p_clinic uuid,p_tutor uuid,p_purpose text,p_digest bytea,p_confirmed boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; v_state text; proof_id uuid; expiry timestamptz:=now()+interval '24 hours';
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if p_confirmed is distinct from true or p_purpose is null or p_purpose not in ('activate','recover') or p_digest is null or octet_length(p_digest)<>32 then raise exception using errcode='22023',message='Confirmação necessária';end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor for update;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 if exists(select 1 from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor and activation_started_at is not null and activation_finished_at is null) then raise exception using errcode='40001',message='Ativação requer revisão administrativa';end if;
 select identity_state into v_state from exames_private.tutor_accounts where clinic_id=p_clinic and tutor_id=p_tutor;
 if (p_purpose='activate' and v_state in ('verified','revoked')) or (p_purpose='recover' and (v_state is null or v_state='pending')) then raise exception using errcode='22023',message='Finalidade inválida';end if;
 if p_purpose='recover' then
 update exames_private.tutor_accounts set identity_state='revoked',revoked_at=now() where clinic_id=p_clinic and tutor_id=p_tutor;
 end if;
 insert into exames_private.owner_proofs(clinic_id,tutor_id,purpose,digest,issued_by,expires_at) values(p_clinic,p_tutor,p_purpose,p_digest,actor,expiry)
 on conflict(clinic_id,tutor_id) do update set id=gen_random_uuid(),purpose=excluded.purpose,digest=excluded.digest,issued_by=excluded.issued_by,issued_at=now(),expires_at=excluded.expires_at,attempts=0,used_at=null,revoked_at=null,activation_started_at=null,activation_finished_at=null
 returning id into proof_id;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'tutor',p_tutor,'owner_proof_issued',jsonb_build_object('purpose',p_purpose,'proof_id',proof_id,'expires_at',expiry,'identity_checked',true));
 return jsonb_build_object('expires_at',expiry,'purpose',p_purpose);
end $$;
create or replace function exames_private.require_live_session(p_staff boolean) returns uuid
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
 and not exists(select 1 from exames_private.tutor_accounts a where a.auth_user_id=actor and a.session_floor is not null and (s.created_at is null or s.created_at<=a.session_floor))
 and (not p_staff or (assurance='aal2' and s.aal::text='aal2'))
 ) then raise exception using errcode='42501',message='Sessão inválida'; end if;
 return actor;
end $$;

-- Commit the claim BEFORE calling the external Auth provider. An ambiguous
-- external result never permits automatic retry or reissue.
create function exames_private.owner_activation_begin(p_clinic uuid,p_lookup bytea,p_tutor uuid,p_purpose text,p_digest bytea) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare candidate jsonb;p exames_private.owner_proofs%rowtype;
begin
 if p_digest is null or octet_length(p_digest)<>32 then return null;end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor and cpf_lookup=p_lookup for update;
 if not found then return null;end if;
 candidate:=exames_private.owner_activation_target(p_clinic,p_lookup,p_purpose);
 if candidate is null or candidate->>'tutor_id'<>p_tutor::text then return null;end if;
 select * into p from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor for update;
 if not found or p.purpose<>p_purpose or p.revoked_at is not null or p.used_at is not null or p.expires_at<=clock_timestamp() or p.attempts>=5 then return null;end if;
 if p.digest<>p_digest then
 update exames_private.owner_proofs set attempts=attempts+1 where clinic_id=p_clinic and tutor_id=p_tutor;
 return null;
 end if;
 update exames_private.owner_proofs set used_at=clock_timestamp(),activation_started_at=clock_timestamp() where clinic_id=p_clinic and tutor_id=p_tutor;
 return jsonb_build_object('id',candidate->>'id','proof_id',p.id);
end $$;
create function exames_private.owner_activation_finish(p_clinic uuid,p_lookup bytea,p_tutor uuid,p_purpose text,p_proof uuid,p_user uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare candidate jsonb;p exames_private.owner_proofs%rowtype;
begin
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor and cpf_lookup=p_lookup for update;
 if not found then return false;end if;
 select * into p from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor and id=p_proof for update;
 if not found or p.purpose<>p_purpose or p.activation_started_at is null or p.activation_finished_at is not null or p.used_at is null then return false;end if;
 candidate:=exames_private.owner_activation_target(p_clinic,p_lookup,p_purpose);
 if candidate is null or candidate->>'id'<>p_user::text or candidate->>'tutor_id'<>p_tutor::text then return false;end if;
 update exames_private.owner_proofs set activation_finished_at=clock_timestamp() where clinic_id=p_clinic and tutor_id=p_tutor;
 if p.revoked_at is not null or p.expires_at<=clock_timestamp() then return false;end if;
 update exames_private.tutor_accounts set identity_state='verified',verified_at=clock_timestamp(),revoked_at=null,session_floor=clock_timestamp() where clinic_id=p_clinic and tutor_id=p_tutor and auth_user_id=p_user;
 return found;
end $$;
revoke all on function exames_private.owner_activation_target(uuid,bytea,text),exames_private.owner_activation_begin(uuid,bytea,uuid,text,bytea),exames_private.owner_activation_finish(uuid,bytea,uuid,text,uuid,uuid) from public,anon,authenticated,service_role,exames_gateway;
grant execute on function exames_private.owner_activation_target(uuid,bytea,text),exames_private.owner_activation_begin(uuid,bytea,uuid,text,bytea),exames_private.owner_activation_finish(uuid,bytea,uuid,text,uuid,uuid) to exames_owner_login;
