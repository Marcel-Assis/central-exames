-- Identity proof lifecycle, not authentication or password provisioning.
create table exames_private.owner_proofs (
 clinic_id uuid not null,tutor_id uuid not null,
 id uuid not null default gen_random_uuid(),
 purpose text not null check(purpose in ('activate','recover')),
 digest bytea not null check(octet_length(digest)=32),
 issued_by uuid not null,issued_at timestamptz not null default now(),
 expires_at timestamptz not null,attempts integer not null default 0 check(attempts between 0 and 5),
 used_at timestamptz,revoked_at timestamptz,
 primary key(clinic_id,tutor_id),unique(id),
 foreign key(clinic_id,tutor_id) references exames_private.tutors(clinic_id,id),
 foreign key(clinic_id,issued_by) references exames_private.memberships(clinic_id,auth_user_id),
 check(expires_at>issued_at),check(expires_at<=issued_at+interval '24 hours')
);
create index owner_proofs_issuer_idx on exames_private.owner_proofs(clinic_id,issued_by);
alter table exames_private.owner_proofs enable row level security;
alter table exames_private.owner_proofs force row level security;
revoke all on exames_private.owner_proofs from public,anon,authenticated,service_role,exames_gateway;
create function exames_private.gateway_owner_proof_status(p_clinic uuid,p_tutor uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; result jsonb;
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 select jsonb_build_object('account_state',coalesce(a.identity_state,'unlinked'),
 'proof',case when p.id is null then null else jsonb_build_object('purpose',p.purpose,'expires_at',p.expires_at,'attempts',p.attempts,
 'state',case when p.revoked_at is not null then 'revoked' when p.used_at is not null then 'used' when p.expires_at<=now() then 'expired' when p.attempts>=5 then 'locked' else 'available' end) end)
 into result from exames_private.tutors t left join exames_private.tutor_accounts a on (a.clinic_id,a.tutor_id)=(t.clinic_id,t.id)
 left join exames_private.owner_proofs p on (p.clinic_id,p.tutor_id)=(t.clinic_id,t.id)
 where t.clinic_id=p_clinic and t.id=p_tutor;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 return result;
end $$;
create function exames_private.gateway_owner_proof_issue(p_clinic uuid,p_tutor uuid,p_purpose text,p_digest bytea,p_confirmed boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; v_state text; proof_id uuid; expiry timestamptz:=now()+interval '24 hours';
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if p_confirmed is distinct from true or p_purpose is null or p_purpose not in ('activate','recover') or p_digest is null or octet_length(p_digest)<>32 then raise exception using errcode='22023',message='Confirmação necessária';end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor for update;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 select identity_state into v_state from exames_private.tutor_accounts where clinic_id=p_clinic and tutor_id=p_tutor;
 if (p_purpose='activate' and v_state in ('verified','revoked')) or (p_purpose='recover' and (v_state is null or v_state='pending')) then raise exception using errcode='22023',message='Finalidade inválida';end if;
 if p_purpose='recover' then
 update exames_private.tutor_accounts set identity_state='revoked',revoked_at=now() where clinic_id=p_clinic and tutor_id=p_tutor;
 end if;
 insert into exames_private.owner_proofs(clinic_id,tutor_id,purpose,digest,issued_by,expires_at) values(p_clinic,p_tutor,p_purpose,p_digest,actor,expiry)
 on conflict(clinic_id,tutor_id) do update set id=gen_random_uuid(),purpose=excluded.purpose,digest=excluded.digest,issued_by=excluded.issued_by,issued_at=now(),expires_at=excluded.expires_at,attempts=0,used_at=null,revoked_at=null
 returning id into proof_id;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,metadata) values(p_clinic,actor,'tutor',p_tutor,'owner_proof_issued',jsonb_build_object('purpose',p_purpose,'proof_id',proof_id,'expires_at',expiry,'identity_checked',true));
 return jsonb_build_object('expires_at',expiry,'purpose',p_purpose);
end $$;
create function exames_private.gateway_owner_revoke(p_clinic uuid,p_tutor uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; reason text:=nullif(trim(p_reason),'');
begin
 actor:=exames_private.require_live_session(true);perform exames_private.require_staff(p_clinic,'manage');
 if reason is null or length(reason)>240 then raise exception using errcode='22023',message='Motivo obrigatório';end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor for update;
 if not found then raise exception using errcode='42501',message='Cadastro indisponível';end if;
 update exames_private.tutor_accounts set identity_state='revoked',revoked_at=now() where clinic_id=p_clinic and tutor_id=p_tutor;
 update exames_private.owner_proofs set revoked_at=now() where clinic_id=p_clinic and tutor_id=p_tutor and revoked_at is null;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action,reason) values(p_clinic,actor,'tutor',p_tutor,'owner_access_revoked',reason);
 return jsonb_build_object('ok',true);
end $$;
-- Internal ONLY; no HTTP operation exposes this. Requires a real, verified Auth session
-- bound to the pending/revoked tutor account. Consuming proof never grants access.
-- Future broker must provision Auth securely, replace provisional credential, revoke
-- old sessions and complete identity in a separate audited, protected flow.
create function exames_private.gateway_owner_proof_claim(p_clinic uuid,p_tutor uuid,p_purpose text,p_digest bytea) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; p exames_private.owner_proofs%rowtype; v_state text;
begin
 actor:=exames_private.require_live_session(false);
 if p_purpose is null or p_purpose not in ('activate','recover') or p_digest is null or octet_length(p_digest)<>32 then return jsonb_build_object('accepted',false);end if;
 if not exists(select 1 from exames_private.tutor_accounts a join exames_private.clinics c on c.id=a.clinic_id where a.clinic_id=p_clinic and a.tutor_id=p_tutor and a.auth_user_id=actor and c.active) then return jsonb_build_object('accepted',false);end if;
 perform 1 from exames_private.tutors where clinic_id=p_clinic and id=p_tutor for update;
 select identity_state into v_state from exames_private.tutor_accounts where clinic_id=p_clinic and tutor_id=p_tutor and auth_user_id=actor;
 if not found or (p_purpose='activate' and v_state<>'pending') or (p_purpose='recover' and v_state<>'revoked') then return jsonb_build_object('accepted',false);end if;
 select * into p from exames_private.owner_proofs where clinic_id=p_clinic and tutor_id=p_tutor for update;
 if not found or p.purpose<>p_purpose or p.revoked_at is not null or p.used_at is not null or p.expires_at<=now() or p.attempts>=5 then return jsonb_build_object('accepted',false);end if;
 if p.digest<>p_digest then
 update exames_private.owner_proofs set attempts=attempts+1 where clinic_id=p_clinic and tutor_id=p_tutor;
 return jsonb_build_object('accepted',false);
 end if;
 update exames_private.owner_proofs set used_at=now() where clinic_id=p_clinic and tutor_id=p_tutor;
 return jsonb_build_object('accepted',true,'proof_id',p.id);
end $$;
revoke all on function exames_private.gateway_owner_proof_status(uuid,uuid),exames_private.gateway_owner_proof_issue(uuid,uuid,text,bytea,boolean),exames_private.gateway_owner_revoke(uuid,uuid,text),exames_private.gateway_owner_proof_claim(uuid,uuid,text,bytea) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_owner_proof_status(uuid,uuid),exames_private.gateway_owner_proof_issue(uuid,uuid,text,bytea,boolean),exames_private.gateway_owner_revoke(uuid,uuid,text),exames_private.gateway_owner_proof_claim(uuid,uuid,text,bytea) to exames_gateway;
