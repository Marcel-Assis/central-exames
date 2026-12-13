-- Reuse existing provision lease; allow authorized reception to recover pending account creation.
create or replace function exames_private.gateway_owner_provision_claim(p_clinic uuid,p_tutor uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; j exames_private.owner_provision_jobs%rowtype; alias text; auth_id uuid; lease_id uuid;
begin
 actor:=exames_private.require_live_session(true);begin perform exames_private.require_staff(p_clinic,'register'); exception when insufficient_privilege then perform exames_private.require_staff(p_clinic,'manage'); end;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor for update;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 if exists(select 1 from exames_private.tutor_accounts where clinic_id=p_clinic and tutor_id=p_tutor) then return jsonb_build_object('state','existing');end if;
 select * into j from exames_private.owner_provision_jobs where clinic_id=p_clinic and tutor_id=p_tutor for update;
 if not found or j.linked_at is not null then return jsonb_build_object('state','attention');end if;
 alias:='tutor-'||j.id::text||'@central-exames.invalid';
 -- Never adopt an account just because its email matches: require server-set provenance.
 select u.id into auth_id from auth.users u where lower(u.email)=alias and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now()) and u.raw_app_meta_data->>'exames_provision_job'=j.id::text and u.raw_app_meta_data->>'exames_kind'='tutor_pending';
 if auth_id is not null then
  if exists(select 1 from exames_private.memberships where auth_user_id=auth_id) or exists(select 1 from exames_private.tutor_accounts where auth_user_id=auth_id) then return jsonb_build_object('state','attention');end if;
  insert into exames_private.tutor_accounts(clinic_id,tutor_id,auth_user_id,identity_state) values(p_clinic,p_tutor,auth_id,'pending');
  update exames_private.owner_provision_jobs set linked_at=now(),lease=null,lease_until=null where clinic_id=p_clinic and tutor_id=p_tutor;
  insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'tutor',p_tutor,'owner_account_provisioned',jsonb_build_object('job_id',j.id,'identity_state','pending'));
  return jsonb_build_object('state','linked');
 end if;
 if exists(select 1 from auth.users where lower(email)=alias) then return jsonb_build_object('state','attention');end if;
 if j.lease_until>now() then return jsonb_build_object('state','queued');end if;
 lease_id:=gen_random_uuid();
 update exames_private.owner_provision_jobs set lease=lease_id,lease_until=now()+interval '2 minutes',attempts=attempts+1 where clinic_id=p_clinic and tutor_id=p_tutor;
 return jsonb_build_object('state','create','job_id',j.id,'alias',alias,'lease',lease_id);
end $$;
create or replace function exames_private.gateway_owner_proof_status(p_clinic uuid,p_tutor uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 select jsonb_build_object('account_state',coalesce(a.identity_state,'unlinked'),
 'activation_inconclusive',coalesce(p.activation_started_at is not null and p.activation_finished_at is null,false),
 'proof',case when p.id is null then null else jsonb_build_object('purpose',p.purpose,'expires_at',p.expires_at,'attempts',p.attempts,
 'state',case when p.revoked_at is not null then 'revoked' when p.used_at is not null then 'used' when p.expires_at<=now() then 'expired' when p.attempts>=5 then 'locked' else 'available' end) end)
 into result from exames_private.tutors t left join exames_private.tutor_accounts a on (a.clinic_id,a.tutor_id)=(t.clinic_id,t.id)
 left join exames_private.owner_proofs p on (p.clinic_id,p.tutor_id)=(t.clinic_id,t.id)
 where t.clinic_id=p_clinic and t.id=p_tutor;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 return result;
end $$;
