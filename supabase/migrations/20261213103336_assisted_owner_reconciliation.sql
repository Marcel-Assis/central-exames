-- Confirm only the same interrupted operation; never perform another password write.
create function exames_private.gateway_owner_assisted_reconcile(p_clinic uuid,p_tutor uuid,p_lookup bytea,p_purpose text,p_marker bytea) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; p exames_private.owner_proofs%rowtype; candidate jsonb; alias text;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if p_marker is null or octet_length(p_marker)<>32 then return null;end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor and cpf_lookup=p_lookup for update;
 if not found then return null;end if;
 select * into p from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor for update;
 if not found or p.issued_by<>actor or p.purpose is distinct from p_purpose or p.activation_started_at is null or p.activation_finished_at is not null or p.used_at is null or p.revoked_at is not null or p.expires_at<=clock_timestamp() or p.attempts>=5 then return null;end if;
 update exames_private.owner_proofs set attempts=attempts+1 where clinic_id=p_clinic and tutor_id=p_tutor;
 if p.digest is distinct from p_marker then return null;end if;
 candidate:=exames_private.owner_activation_target(p_clinic,p_lookup,p_purpose);
 if candidate is null or candidate->>'tutor_id'<>p_tutor::text then return null;end if;
 select u.email into alias from auth.users u where u.id=(candidate->>'id')::uuid;
 if alias is null then return null;end if;
 return jsonb_build_object('id',candidate->>'id','proof_id',p.id,'alias',alias);
end $$;
revoke all on function exames_private.gateway_owner_assisted_reconcile(uuid,uuid,bytea,text,bytea) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_owner_assisted_reconcile(uuid,uuid,bytea,text,bytea) to exames_gateway;
create or replace function exames_private.gateway_owner_assisted_finish(p_clinic uuid,p_tutor uuid,p_lookup bytea,p_purpose text,p_proof uuid,p_user uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result boolean;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if not exists(select 1 from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor and id=p_proof and issued_by=actor) then return false;end if;
 result:=exames_private.owner_activation_finish(p_clinic,p_lookup,p_tutor,p_purpose,p_proof,p_user);
 if result then
 update exames_private.owner_proofs set digest=decode(replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),'hex') where clinic_id=p_clinic and tutor_id=p_tutor and id=p_proof;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'tutor',p_tutor,'owner_assisted_completed',jsonb_build_object('purpose',p_purpose,'operation_id',p_proof));
 end if;
 return result;
end $$;
