do $test$
declare c uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); prof uuid:=gen_random_uuid(); typ uuid:=gen_random_uuid(); tid uuid; pid uuid; eid uuid; r jsonb; r2 jsonb; n int:=0; today date:=(now() at time zone 'America/Sao_Paulo')::date; h bytea:=decode(repeat('ab',32),'hex'); h2 bytea:=decode(repeat('ef',32),'hex'); cipher bytea:=decode(repeat('cd',39),'hex'); payload jsonb;
begin
 begin
 grant exames_gateway to postgres with set true, inherit false;
 insert into auth.users(id,email,is_anonymous,email_confirmed_at) values(staff,staff::text||'@example.invalid',false,now());
 insert into auth.sessions(id,user_id,aal,not_after) values(sid,staff,'aal2',now()+interval '1 hour');
 insert into exames_private.clinics(id,name) values(c,'SYNTHETIC');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Doctor demo','doctor');
 insert into exames_private.membership_permissions(clinic_id,auth_user_id,permission) values(c,staff,'register');
 insert into exames_private.professionals(clinic_id,id,name,auth_user_id) values(c,prof,'Doctor demo',staff);
 insert into exames_private.exam_types(clinic_id,id,name,days,business_days) values(c,typ,'Exam demo',2,false);
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 set local role exames_gateway;
 payload:=jsonb_build_object('pet_name','Thor','types',jsonb_build_array(typ),'responsible_professional_id',prof,'realized',true,'recorded_on',today-1,'expect_new_tutor',true);
 r:=exames_private.gateway_register(c,'offline-1',h,cipher,'00',1,payload);tid:=(r->>'tutor_id')::uuid;pid:=(r->>'pet_id')::uuid;eid:=(r->'exams'->0->>'id')::uuid;
 if (r->'exams'->0->>'due_date')::date<>today+1 then raise exception 'original deadline';end if;n:=n+1;
 r2:=exames_private.gateway_register(c,'offline-1',h,cipher,'00',1,payload);if r<>r2 then raise exception 'idempotency before guard';end if;n:=n+1;
 begin perform exames_private.gateway_register(c,'offline-2',h,cipher,'00',1,payload);raise exception 'existing CPF guard bypass';exception when serialization_failure then n:=n+1;end;
 r:=exames_private.gateway_register(c,'offline-2',h,cipher,'00',1,(payload-'pet_name')||jsonb_build_object('pet_id',pid,'expect_new_tutor',false,'confirm_duplicate',true));if r->>'tutor_id'<>tid::text or r->>'pet_id'<>pid::text then raise exception 'reuse verified patient';end if;n:=n+1;
 begin perform exames_private.gateway_register(c,'future',h2,cipher,'01',1,payload||jsonb_build_object('recorded_on',today+1));raise exception 'future date accepted';exception when invalid_parameter_value then n:=n+1;end;
 begin perform exames_private.gateway_register(c,'old',h2,cipher,'01',1,payload||jsonb_build_object('recorded_on',today-31));raise exception 'old date accepted';exception when invalid_parameter_value then n:=n+1;end;
 reset role;
 if (select count(*) from exames_private.tutors where clinic_id=c)<>1 or (select count(*) from exames_private.pets where clinic_id=c)<>1 or (select count(*) from exames_private.exams where clinic_id=c)<>2 or (select count(*) from exames_private.owner_provision_jobs where clinic_id=c)<>1 then raise exception 'duplicates';end if;n:=n+1;
 if not exists(select 1 from exames_private.exams where clinic_id=c and id=eid and requested_on=today-1 and performed_on=today-1 and due_date=today+1) then raise exception 'dates';end if;n:=n+1;
 if not exists(select 1 from exames_private.audit_events where clinic_id=c and entity_id=eid and metadata->>'recorded_on'=(today-1)::text and metadata->>'synced_on'=today::text) then raise exception 'audit';end if;n:=n+1;
 if n<>9 then raise exception 'count %',n;end if;
 raise exception using errcode='P7777',message='rollback fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '9 offline registration checks passed' as result,(select count(*) from exames_private.exams) as exams,(select count(*) from auth.users) as users;