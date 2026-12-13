-- Supersedes code-based activation. Staff verifies identity in person;
-- CPF is the provisional credential, not proof of identity.
create function exames_private.gateway_owner_assisted_begin(p_clinic uuid,p_tutor uuid,p_lookup bytea,p_purpose text,p_marker bytea,p_confirmed boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; candidate jsonb; proof_id uuid; v_state text;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if p_confirmed is distinct from true or p_purpose is null or p_purpose not in ('activate','recover') or p_marker is null or octet_length(p_marker)<>32 then raise exception using errcode='22023',message='Confirmação necessária';end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor and cpf_lookup=p_lookup for update;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 if exists(select 1 from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor and activation_started_at is not null and activation_finished_at is null) then raise exception using errcode='40001',message='Ativação inconclusiva';end if;
 select identity_state into v_state from exames_private.tutor_accounts where clinic_id=p_clinic and tutor_id=p_tutor;
 if not found or (p_purpose='activate' and v_state<>'pending') or (p_purpose='recover' and v_state not in ('verified','revoked')) then raise exception using errcode='22023',message='Finalidade inválida';end if;
 if p_purpose='recover' then update exames_private.tutor_accounts set identity_state='revoked',revoked_at=now() where clinic_id=p_clinic and tutor_id=p_tutor;end if;
 candidate:=exames_private.owner_activation_target(p_clinic,p_lookup,p_purpose);
 if candidate is null or candidate->>'tutor_id'<>p_tutor::text then raise exception using errcode='42501',message='Conta indisponível';end if;
 -- Internal marker is never a credential, never returned to the browser.
 insert into exames_private.owner_proofs(clinic_id,tutor_id,purpose,digest,issued_by,expires_at,used_at,activation_started_at)
 values(p_clinic,p_tutor,p_purpose,p_marker,actor,now()+interval '24 hours',clock_timestamp(),clock_timestamp())
 on conflict(clinic_id,tutor_id) do update set id=gen_random_uuid(),purpose=excluded.purpose,digest=excluded.digest,issued_by=excluded.issued_by,issued_at=now(),expires_at=excluded.expires_at,attempts=0,used_at=excluded.used_at,activation_started_at=excluded.activation_started_at,activation_finished_at=null,revoked_at=null returning id into proof_id;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'tutor',p_tutor,'owner_assisted_started',jsonb_build_object('purpose',p_purpose,'operation_id',proof_id,'identity_checked',true));
 return jsonb_build_object('id',candidate->>'id','proof_id',proof_id);
end $$;
create function exames_private.gateway_owner_assisted_finish(p_clinic uuid,p_tutor uuid,p_lookup bytea,p_purpose text,p_proof uuid,p_user uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result boolean;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if not exists(select 1 from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor and id=p_proof and issued_by=actor) then return false;end if;
 result:=exames_private.owner_activation_finish(p_clinic,p_lookup,p_tutor,p_purpose,p_proof,p_user);
 if result then insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'tutor',p_tutor,'owner_assisted_completed',jsonb_build_object('purpose',p_purpose,'operation_id',p_proof));end if;
 return result;
end $$;
revoke all on function exames_private.gateway_owner_assisted_begin(uuid,uuid,bytea,text,bytea,boolean),exames_private.gateway_owner_assisted_finish(uuid,uuid,bytea,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_owner_assisted_begin(uuid,uuid,bytea,text,bytea,boolean),exames_private.gateway_owner_assisted_finish(uuid,uuid,bytea,text,uuid,uuid) to exames_gateway;
-- Disable the former code issuance/claim and anonymous activation path.
revoke execute on function exames_private.gateway_owner_proof_issue(uuid,uuid,text,bytea,boolean),exames_private.gateway_owner_proof_claim(uuid,uuid,text,bytea) from exames_gateway;
revoke execute on function exames_private.owner_activation_target(uuid,bytea,text),exames_private.owner_activation_begin(uuid,bytea,uuid,text,bytea),exames_private.owner_activation_finish(uuid,bytea,uuid,text,uuid,uuid) from exames_owner_login;
