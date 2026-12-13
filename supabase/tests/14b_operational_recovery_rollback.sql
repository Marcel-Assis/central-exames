do $test$
declare c uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); tutor uuid:=gen_random_uuid(); tid uuid:=gen_random_uuid(); jid uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); h bytea:=decode(repeat('ab',32),'hex'); marker bytea:=decode(repeat('cd',32),'hex'); r jsonb; n int:=0;
begin
 begin
 grant exames_gateway to postgres with inherit false,set true;
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(staff,staff::text||'@example.invalid',now(),false);
 insert into auth.sessions(id,user_id,aal,not_after,created_at) values(sid,staff,'aal2',now()+interval '1 hour',now()-interval '1 minute');
 insert into exames_private.clinics(id,name) values(c,'Ficticia'),(other,'Outra');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Ficticio','desk');
 insert into exames_private.membership_permissions(clinic_id,auth_user_id,permission) values(c,staff,'manage');
 insert into exames_private.tutors(clinic_id,id,cpf_lookup,cpf_ciphertext,cpf_last2) values(c,tid,h,decode(repeat('cd',39),'hex'),'00');
 insert into exames_private.owner_provision_jobs(clinic_id,tutor_id,id,created_by) values(c,tid,jid,staff);
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 set local role exames_gateway;
 r:=exames_private.gateway_owner_proof_status(c,tid);if r->>'account_state'<>'unlinked' or (r->>'activation_inconclusive')::boolean is distinct from false then raise exception 'status';end if;n:=n+1;
 r:=exames_private.gateway_owner_provision_claim(c,tid);if r->>'state'<>'create' or r->>'job_id'<>jid::text then raise exception 'claim manage';end if;n:=n+1;
 r:=exames_private.gateway_owner_provision_claim(c,tid);if r->>'state'<>'queued' then raise exception 'lease';end if;n:=n+1;
 begin perform exames_private.gateway_owner_provision_claim(other,tid);raise exception 'cross clinic';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 insert into auth.users(id,email,email_confirmed_at,is_anonymous,raw_app_meta_data) values(tutor,'tutor-'||jid::text||'@central-exames.invalid',now(),false,jsonb_build_object('exames_provision_job',jid::text,'exames_kind','tutor_pending'));
 set local role exames_gateway;
 r:=exames_private.gateway_owner_provision_claim(c,tid);if r->>'state'<>'linked' then raise exception 'link';end if;n:=n+1;
 r:=exames_private.gateway_owner_provision_claim(c,tid);if r->>'state'<>'existing' then raise exception 'existing';end if;n:=n+1;
 r:=exames_private.gateway_owner_assisted_begin(c,tid,h,'activate',marker,true);
 r:=exames_private.gateway_owner_proof_status(c,tid);if (r->>'activation_inconclusive')::boolean is distinct from true then raise exception 'inconclusive';end if;n:=n+1;
 reset role;
 delete from exames_private.membership_permissions where clinic_id=c and auth_user_id=staff and permission='manage';
 set local role exames_gateway;
 begin perform exames_private.gateway_owner_provision_claim(c,tid);raise exception 'no permission';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if n<>8 then raise exception 'count %',n;end if;
 raise exception using errcode='P7777',message='rollback';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '8 operational recovery checks passed' as result,(select count(*) from exames_private.owner_provision_jobs) as jobs,(select count(*) from auth.users) as users;