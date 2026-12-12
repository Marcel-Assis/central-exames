-- Run only in isolated empty development project; all fixtures rolled back.
do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); rejected integer:=0;
begin
 begin
 insert into exames_private.clinics(id,name) values(a,'SYNTHETIC A'),(b,'SYNTHETIC B');
 insert into exames_private.tutors(clinic_id,id,cpf_lookup,cpf_ciphertext,cpf_last2) values(a,t,decode(repeat('ab',32),'hex'),decode('ab','hex'),'00');
 insert into exames_private.pets(clinic_id,id,tutor_id,name) values(a,p,t,'SYNTHETIC PET');
 begin insert into exames_private.pets(clinic_id,tutor_id,name) values(b,t,'INVALID'); exception when foreign_key_violation then rejected:=rejected+1; end;
 begin insert into exames_private.tutors(clinic_id,cpf_lookup,cpf_ciphertext,cpf_last2) values(a,decode(repeat('ab',32),'hex'),decode('ab','hex'),'00'); exception when unique_violation then rejected:=rejected+1; end;
 begin insert into exames_private.exam_types(clinic_id,name,days) values(a,'INVALID',-1); exception when check_violation then rejected:=rejected+1; end;
 if rejected<>3 then raise exception 'INVARIANT FAILURE'; end if;
 raise exception using errcode='P7777',message='Rollback synthetic fixtures';
 exception when sqlstate 'P7777' then null;
 end;
 raise notice 'Three negative integrity tests passed; fixtures rolled back';
end $test$;
select '3 integrity tests passed' as result,(select count(*) from exames_private.clinics) as remaining_clinics,(select count(*) from exames_private.tutors) as remaining_tutors,(select count(*) from exames_private.pets) as remaining_pets;
