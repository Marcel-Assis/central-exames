do $test$
declare c uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); tutor uuid:=gen_random_uuid(); tid uuid:=gen_random_uuid(); jid uuid:=gen_random_uuid(); h bytea:=decode(repeat('ab',32),'hex'); r jsonb; n int:=0;
begin
 begin
 grant exames_owner_login to postgres with inherit false,set true;
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(staff,staff::text||'@example.invalid',now(),false);
 insert into auth.users(id,email,email_confirmed_at,is_anonymous,raw_app_meta_data) values(tutor,'tutor-'||jid::text||'@central-exames.invalid',now(),false,jsonb_build_object('exames_provision_job',jid::text,'exames_kind','tutor_pending'));
 insert into exames_private.clinics(id,name) values(c,'Ficticia'),(other,'Outra');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Ficticio','desk');
 insert into exames_private.tutors(clinic_id,id,cpf_lookup,cpf_ciphertext,cpf_last2) values(c,tid,h,decode(repeat('cd',39),'hex'),'00');
 insert into exames_private.owner_provision_jobs(clinic_id,tutor_id,id,created_by,linked_at) values(c,tid,jid,staff,now());
 insert into exames_private.tutor_accounts(clinic_id,tutor_id,auth_user_id,identity_state) values(c,tid,tutor,'pending');
 set local role exames_owner_login;
 if exames_private.owner_login_resolve(c,h) is not null then raise exception 'pending resolved';end if;n:=n+1;
 begin perform 1 from exames_private.tutors;raise exception 'table exposed';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 update exames_private.tutor_accounts set identity_state='verified',verified_at=now() where clinic_id=c and tutor_id=tid;
 set local role exames_owner_login;
 r:=exames_private.owner_login_resolve(c,h);
 if r->>'id' is distinct from tutor::text or r->>'alias' is distinct from 'tutor-'||jid::text||'@central-exames.invalid' or (select count(*) from jsonb_object_keys(r))<>2 then raise exception 'resolution';end if;n:=n+1;
 if exames_private.owner_login_resolve(other,h) is not null or exames_private.owner_login_resolve(c,decode(repeat('ef',32),'hex')) is not null then raise exception 'isolation';end if;n:=n+1;
 reset role;
 update auth.users set raw_app_meta_data='{}' where id=tutor;
 set local role exames_owner_login;
 if exames_private.owner_login_resolve(c,h) is not null then raise exception 'untrusted provenance';end if;n:=n+1;
 reset role;
 update auth.users set raw_app_meta_data=jsonb_build_object('exames_provision_job',jid::text,'exames_kind','tutor_pending') where id=tutor;
 update exames_private.tutor_accounts set identity_state='revoked',revoked_at=now() where clinic_id=c and tutor_id=tid;
 set local role exames_owner_login;
 if exames_private.owner_login_resolve(c,h) is not null then raise exception 'revoked resolved';end if;n:=n+1;
 reset role;
 if has_function_privilege('authenticated','exames_private.owner_login_resolve(uuid,bytea)','EXECUTE') or has_function_privilege('anon','exames_private.owner_login_resolve(uuid,bytea)','EXECUTE') or has_function_privilege('exames_gateway','exames_private.owner_login_resolve(uuid,bytea)','EXECUTE') then raise exception 'grant';end if;n:=n+1;
 if n<>7 then raise exception 'count %',n;end if;
 raise exception using errcode='P7777',message='rollback';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '7 CPF login checks passed' as result,(select count(*) from exames_private.clinics) as clinics,(select count(*) from auth.users) as users;