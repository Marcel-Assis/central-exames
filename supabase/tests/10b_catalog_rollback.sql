do $test$
declare c uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); prof uuid:=gen_random_uuid(); typ uuid; rule_id uuid; eid uuid; r jsonb; n int:=0; h bytea:=decode(repeat('ab',32),'hex');
begin
 begin
 grant exames_gateway to postgres with set true, inherit false;
 insert into auth.users(id,email,is_anonymous) values(staff,staff::text||'@example.invalid',false);
 insert into auth.sessions(id,user_id,aal,not_after) values(sid,staff,'aal2',now()+interval '1 hour');
 insert into exames_private.clinics(id,name) values(c,'SYNTHETIC'),(other,'OTHER');
 insert into exames_private.memberships(clinic_id,auth_user_id,display_name,role) values(c,staff,'Admin demo','admin');
 insert into exames_private.membership_permissions(clinic_id,auth_user_id,permission) select c,staff,x from unnest(array['catalog','register']) x;
 insert into exames_private.professionals(clinic_id,id,name,auth_user_id) values(c,prof,'Doctor demo',staff);
 perform set_config('request.jwt.claim.sub',staff::text,true);perform set_config('request.jwt.claim.session_id',sid::text,true);perform set_config('request.jwt.claim.aal','aal2',true);
 set local role exames_gateway;
 r:=exames_private.gateway_catalog(c);if (r->>'revision')::int<>1 then raise exception 'initial revision';end if;n:=n+1;
 r:=exames_private.gateway_catalog_save(c,1,'{"kind":"type","name":"Hemograma fictício","days":2,"business_days":false,"active":true}');typ:=(r->>'id')::uuid;if (r->>'revision')::int<>2 then raise exception 'creation';end if;n:=n+1;
 begin perform exames_private.gateway_catalog_save(c,1,'{"kind":"type","name":"Stale","days":2,"business_days":false,"active":true}');raise exception 'stale accepted';exception when serialization_failure then n:=n+1;end;
 begin perform exames_private.gateway_catalog_save(c,2,'{"kind":"type","name":"Invalid","days":-1,"business_days":false,"active":true}');raise exception 'invalid days';exception when invalid_parameter_value then n:=n+1;end;
 r:=exames_private.gateway_catalog_save(c,2,jsonb_build_object('kind','rule','type_id',typ,'professional_id',prof,'days',3,'business_days',false));rule_id:=(r->>'id')::uuid;n:=n+1;
 r:=exames_private.gateway_register(c,'test-1',h,decode(repeat('cd',39),'hex'),'00',1,jsonb_build_object('pet_name','Thor','types',jsonb_build_array(typ),'responsible_professional_id',prof,'realized',true));eid:=(r->'exams'->0->>'id')::uuid;
 r:=exames_private.gateway_catalog_save(c,3,jsonb_build_object('kind','rule','id',rule_id,'type_id',typ,'professional_id',prof,'days',8,'business_days',false));if (r->>'revision')::int<>4 then raise exception 'rule update';end if;n:=n+1;
 r:=exames_private.gateway_catalog_save(c,4,jsonb_build_object('kind','type','id',typ,'name','Hemograma atualizado','days',5,'business_days',true,'active',false));if (r->>'revision')::int<>5 then raise exception 'type update';end if;n:=n+1;
 begin perform exames_private.gateway_catalog_save(c,5,jsonb_build_object('kind','professional','id',prof,'name','Doctor demo','active',false));raise exception 'linked professional deactivated';exception when invalid_parameter_value then n:=n+1;end;
 r:=exames_private.gateway_catalog_save(c,5,'{"kind":"holiday","day":"2027-01-01","description":"Fictício"}');if (r->>'revision')::int<>6 then raise exception 'calendar';end if;n:=n+1;
 r:=exames_private.gateway_catalog_save(c,6,'{"kind":"holiday_remove","day":"2027-01-01"}');if (r->>'revision')::int<>7 then raise exception 'calendar removal';end if;n:=n+1;
 r:=exames_private.gateway_catalog_save(c,7,jsonb_build_object('kind','rule_remove','id',rule_id));if (r->>'revision')::int<>8 then raise exception 'rule removal';end if;n:=n+1;
 begin perform exames_private.gateway_catalog(other);raise exception 'cross clinic';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if (select rule_snapshot->>'days' from exames_private.exams where clinic_id=c and id=eid)<>'3' then raise exception 'snapshot changed';end if;n:=n+1;
 if (select count(*) from exames_private.audit_events where clinic_id=c and action in ('catalog_created','catalog_updated','rule_saved','rule_removed','holiday','holiday_remove'))<>7 then raise exception 'audit';end if;n:=n+1;
 delete from exames_private.membership_permissions where clinic_id=c and auth_user_id=staff and permission='catalog';
 set local role exames_gateway;
 begin perform exames_private.gateway_catalog(c);raise exception 'no permission';exception when insufficient_privilege then n:=n+1;end;
 reset role;
 if n<>15 then raise exception 'unexpected count %',n;end if;
 raise exception using errcode='P7777',message='rollback fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select '15 catalog checks passed' as result,(select count(*) from exames_private.clinics) as clinics,(select count(*) from exames_private.exams) as exams,(select count(*) from auth.users) as users;