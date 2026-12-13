do $test$
declare c uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); r jsonb; n int:=0;
begin
 begin
 grant exames_gateway to postgres with set true, inherit false;
 insert into auth.users(id,email,is_anonymous,email_confirmed_at) values(staff,staff::text||'@example.invalid',false,now());
 insert into auth.sessions(id,user_id,aal,not_after) values(sid,staff,'aal2',now()+interval '1 hour');
 insert into exames_private.clinics(id,name) values(c,'SYNTHETIC'),(other,'OTHER');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Staff demo','desk');
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 set local role exames_gateway;
 r:=exames_private.gateway_sync_status(c);
 if r->>'catalog'<>'1' or r->>'staff'<>'1' or not (r ? 'day') or (select count(*) from jsonb_object_keys(r))<>3 then raise exception 'projection';end if;n:=n+1;
 begin perform exames_private.gateway_sync_status(other);raise exception 'other clinic';exception when insufficient_privilege then n:=n+1;end;
 perform set_config('request.jwt.claim.aal','aal1',true);
 begin perform exames_private.gateway_sync_status(c);raise exception 'no MFA';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 update exames_private.clinics set catalog_revision=2,staff_revision=3 where id=c;
 insert into exames_private.audit_events(clinic_id,actor_user_id,entity_type,entity_id,action) values(c,staff,'clinic',c,'synthetic_notification');
 perform set_config('request.jwt.claim.aal','aal2',true);
 set local role exames_gateway;
 r:=exames_private.gateway_sync_status(c);if r->>'catalog'<>'2' or r->>'staff'<>'3' then raise exception 'revision';end if;n:=n+1;
 begin perform 1 from exames_private.audit_events;raise exception 'direct audit';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 update exames_private.memberships set active=false where clinic_id=c and auth_user_id=staff;
 set local role exames_gateway;
 begin perform exames_private.gateway_sync_status(c);raise exception 'inactive';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if not exists(select 1 from pg_trigger where tgrelid='exames_private.audit_events'::regclass and tgname='exames_audit_notify' and tgenabled='O') then raise exception 'trigger missing';end if;n:=n+1;
 if has_function_privilege('authenticated','exames_private.gateway_sync_status(uuid)','EXECUTE') or has_function_privilege('anon','exames_private.notify_committed_change()','EXECUTE') then raise exception 'public grant';end if;n:=n+1;
 if n<>8 then raise exception 'count %',n;end if;
 raise exception using errcode='P7777',message='rollback fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '8 sync authorization and trigger checks passed' as result,(select count(*) from exames_private.clinics) as clinics,(select count(*) from auth.users) as users;