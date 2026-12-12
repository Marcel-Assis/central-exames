do $test$
declare c uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); owner1 uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); osid uuid:=gen_random_uuid(); xsid uuid:=gen_random_uuid(); prof uuid:=gen_random_uuid(); typ uuid:=gen_random_uuid(); e uuid; rid uuid; r jsonb; payload jsonb; h bytea:=decode(repeat('ab',32),'hex'); n int:=0;
begin
 begin
 grant exames_gateway to postgres with set true, inherit false;
 insert into auth.users(id,email,is_anonymous) values(staff,staff::text||'@example.invalid',false),(owner1,owner1::text||'@example.invalid',false),(other,other::text||'@example.invalid',false);
 insert into auth.sessions(id,user_id,aal,not_after) values(sid,staff,'aal2',now()+interval '1 hour'),(osid,owner1,'aal1',now()+interval '1 hour'),(xsid,other,'aal1',now()+interval '1 hour');
 insert into exames_private.clinics(id,name) values(c,'SYNTHETIC');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Staff demo','desk');
 insert into exames_private.membership_permissions(clinic_id,auth_user_id,permission) select c,staff,x from unnest(array['register','publish','correct','preview']) x;
 insert into exames_private.professionals(clinic_id,id,name) values(c,prof,'Doctor demo');
 insert into exames_private.exam_types(clinic_id,id,name,days) values(c,typ,'Exam demo',2);
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 payload:=jsonb_build_object('pet_name','Pet demo','types',jsonb_build_array(typ),'responsible_professional_id',prof,'realized',true);
 set local role exames_gateway;
 r:=exames_private.gateway_register(c,'test-1',h,decode(repeat('cd',39),'hex'),'00',1,payload);
 e:=(r->'exams'->0->>'id')::uuid;
 reset role;
 insert into exames_private.tutor_accounts(clinic_id,tutor_id,auth_user_id,identity_state,verified_at) values(c,(r->>'tutor_id')::uuid,owner1,'verified',now());
 set local role exames_gateway;
 r:=exames_private.gateway_report_stage(c,e,1,h,12582912);rid:=(r->>'id')::uuid;
 if r->>'object_key'<>c::text||'/'||e::text||'/'||rid::text||'.pdf' then raise exception 'key error';end if;n:=n+1;
 begin perform exames_private.gateway_report_stage(c,e,1,h,0);raise exception 'zero accepted';exception when invalid_parameter_value then n:=n+1;end;
 begin perform exames_private.gateway_report_finalize(c,e,1,rid,h,12582912,null);raise exception 'missing file accepted';exception when invalid_parameter_value then n:=n+1;end;
 begin perform exames_private.gateway_report_stage(c,e,2,h,12582912);raise exception 'stale accepted';exception when serialization_failure then n:=n+1;end;
 begin perform exames_private.gateway_report_read(c,e,rid,true,'view');raise exception 'staged read';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if (select bytes from exames_private.report_versions where clinic_id=c and id=rid)<>12582912 then raise exception 'size rejected';end if;n:=n+1;
 -- Simulate published METADATA only to exercise permission/withdrawal; never insert storage.objects or claim a real file.
 update exames_private.report_versions set state='published',published_at=now() where clinic_id=c and id=rid;
 update exames_private.exams set stage='published',version=2 where clinic_id=c and id=e;
 perform set_config('request.jwt.claim.sub',owner1::text,true);perform set_config('request.jwt.claim.session_id',osid::text,true);perform set_config('request.jwt.claim.aal','aal1',true);
 set local role exames_gateway;
 r:=exames_private.gateway_report_read(c,e,rid,false,'download');if (r->>'bytes')::bigint<>12582912 then raise exception 'owner read error';end if;n:=n+1;
 perform set_config('request.jwt.claim.sub',other::text,true);perform set_config('request.jwt.claim.session_id',xsid::text,true);
 begin perform exames_private.gateway_report_read(c,e,rid,false,'download');raise exception 'other tutor accepted';exception when insufficient_privilege then n:=n+1;end;
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 r:=exames_private.gateway_report_withdraw(c,e,2,'Synthetic correction');if r->>'stage'<>'review' then raise exception 'withdraw failed';end if;n:=n+1;
 begin perform exames_private.gateway_report_read(c,e,rid,true,'view');raise exception 'withdrawn accepted';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if n<>10 then raise exception 'unexpected count %',n;end if;
 raise exception using errcode='P7777',message='rollback fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '10 report checks passed' as result,(select count(*) from exames_private.report_versions) as versions,(select count(*) from storage.objects where bucket_id='central-exames-laudos') as objects,(select count(*) from auth.users) as users;