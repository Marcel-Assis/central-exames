-- Account provisioning intent is atomic with exam registration; no PDF dependency.
create table exames_private.owner_provision_jobs (
 clinic_id uuid not null,tutor_id uuid not null,id uuid not null default gen_random_uuid(),
 created_by uuid not null,created_at timestamptz not null default now(),
 lease uuid,lease_until timestamptz,attempts integer not null default 0 check(attempts>=0),
 linked_at timestamptz,
 primary key(clinic_id,tutor_id),unique(id),
 foreign key(clinic_id,tutor_id) references exames_private.tutors(clinic_id,id),
 foreign key(clinic_id,created_by) references exames_private.memberships(clinic_id,auth_user_id),
 check((lease is null)=(lease_until is null))
);
alter table exames_private.owner_provision_jobs enable row level security;
alter table exames_private.owner_provision_jobs force row level security;
revoke all on exames_private.owner_provision_jobs from public,anon,authenticated,service_role,exames_gateway;
create index owner_provision_actor_idx on exames_private.owner_provision_jobs(clinic_id,created_by);
create or replace function exames_private.gateway_register(p_clinic uuid,p_key text,p_lookup bytea,p_cipher bytea,p_last2 text,p_key_version integer,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb; tid uuid;
begin
 actor:=exames_private.require_live_session(true);
 result:=exames_private.register_batch(p_clinic,p_key,p_lookup,p_cipher,p_last2,p_key_version,p_payload);
 tid:=(result->>'tutor_id')::uuid;
 -- Existing accounts, including pending or revoked, must never be reset or recreated.
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=tid for update;
 if not exists(select 1 from exames_private.tutor_accounts where clinic_id=p_clinic and tutor_id=tid) then
  insert into exames_private.owner_provision_jobs(clinic_id,tutor_id,created_by) values(p_clinic,tid,actor) on conflict(clinic_id,tutor_id) do nothing;
 end if;
 return result;
end $$;
-- Internal only. Reconcile a previously created Auth user after a network failure.
-- The alias has no CPF, is not a real mailbox and is not supplied by the client.
create function exames_private.gateway_owner_provision_claim(p_clinic uuid,p_tutor uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; j exames_private.owner_provision_jobs%rowtype; alias text; auth_id uuid; lease_id uuid;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'register');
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
-- No external account ID is accepted. Reconcile against Auth using the private
-- job provenance, through the same claim function, after the provider call.
revoke all on function exames_private.gateway_owner_provision_claim(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_owner_provision_claim(uuid,uuid) to exames_gateway;
