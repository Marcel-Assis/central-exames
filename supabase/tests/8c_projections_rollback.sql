do $test$
declare c uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); tutor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); tsid uuid:=gen_random_uuid(); prof uuid:=gen_random_uuid(); typ uuid:=gen_random_uuid(); e uuid; t uuid; p uuid; rid uuid:=gen_random_uuid(); r jsonb; n int:=0; h bytea:=decode(repeat('ab',32),'hex');
begin
 begin
 grant exames_gateway to postgres with set true, inherit false;
 insert into auth.users(id,email,is_anonymous) values(staff,staff::text||'@example.invalid',false),(tutor,tutor::text||'@example.invalid',false);
 insert into auth.sessions(id,user_id,aal,not_after) values(sid,staff,'aal2',now()+interval '1 hour'),(tsid,tutor,'aal1',now()+interval '1 hour');
 insert into exames_private.clinics(id,name) values(c,'SYNTHETIC'),(other,'OTHER');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Staff demo','desk');
 insert into exames_private.membership_permissions(clinic_id,auth_user_id,permission) select c,staff,x from unnest(array['register','publish']) x;
 insert into exames_private.professionals(clinic_id,id,name) values(c,prof,'Doctor demo');
 insert into exames_private.exam_types(clinic_id,id,name,days) values(c,typ,'Exam demo',2);
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 set local role exames_gateway;
 r:=exames_private.gateway_context(c);if r->'staff'->>'role'<>'desk' or jsonb_array_length(r->'types')<>1 or jsonb_array_length(r->'professionals')<>1 then raise exception 'context';end if;n:=n+1;
 begin perform exames_private.gateway_context(other);raise exception 'cross clinic';exception when insufficient_privilege then n:=n+1;end;
 r:=exames_private.gateway_lookup(c,h);if (r->>'found')::boolean then raise exception 'found nonexistent';end if;n:=n+1;
 r:=exames_private.gateway_register(c,'test-1',h,decode(repeat('cd',39),'hex'),'00',1,jsonb_build_object('pet_name','Pet demo','types',jsonb_build_array(typ),'responsible_professional_id',prof,'realized',true));
 e:=(r->'exams'->0->>'id')::uuid;t:=(r->>'tutor_id')::uuid;p:=(r->>'pet_id')::uuid;
 r:=exames_private.gateway_lookup(c,h);if not (r->>'found')::boolean or r->'pets'->0->>'id'<>p::text or r->'tutor' ? 'cpf_lookup' or r->'tutor' ? 'cpf_ciphertext' then raise exception 'lookup';end if;n:=n+1;
 r:=exames_private.gateway_report_preflight(c,e,1);if (r->>'replace')::boolean then raise exception 'preflight';end if;n:=n+1;
 begin perform exames_private.gateway_report_preflight(c,e,2);raise exception 'stale';exception when serialization_failure then n:=n+1;end;
 reset role;
 insert into exames_private.tutor_accounts(clinic_id,tutor_id,auth_user_id,identity_state,verified_at) values(c,t,tutor,'verified',now());
 insert into exames_private.report_versions(clinic_id,id,exam_id,version_number,object_key,checksum,bytes,created_by,state,published_at) values(c,rid,e,1,c::text||'/'||e::text||'/'||rid::text||'.pdf',h,123,staff,'published',now());
 update exames_private.exams set stage='published',version=2 where clinic_id=c and id=e;
 set local role exames_gateway;
 r:=exames_private.gateway_staff_list(c,null,null,null,50,0);if r->0->>'report_id'<>rid::text or r->0 ? 'object_key' then raise exception 'staff report projection';end if;n:=n+1;
 begin perform exames_private.gateway_report_preflight(c,e,2);raise exception 'replace without permission';exception when insufficient_privilege then n:=n+1;end;
 perform set_config('request.jwt.claim.sub',tutor::text,true);perform set_config('request.jwt.claim.session_id',tsid::text,true);perform set_config('request.jwt.claim.aal','aal1',true);
 r:=exames_private.gateway_owner_list(c,null,50,0);if r->0->>'report_id'<>rid::text or r->0 ? 'object_key' or r->0 ? 'tutor_id' then raise exception 'owner projection';end if;n:=n+1;
 begin perform exames_private.gateway_lookup(c,h);raise exception 'tutor lookup';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if n<>10 then raise exception 'unexpected count %',n;end if;
 raise exception using errcode='P7777',message='rollback fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '10 projection checks passed' as result,(select count(*) from exames_private.clinics) as clinics,(select count(*) from exames_private.exams) as exams,(select count(*) from auth.users) as users;