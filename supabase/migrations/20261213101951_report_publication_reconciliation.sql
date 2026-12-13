create function exames_private.gateway_report_reconcile(p_clinic uuid,p_exam uuid,p_report uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid; r exames_private.report_versions%rowtype; event_action text;
begin
 actor:=exames_private.require_live_session(true);
 select * into r from exames_private.report_versions where clinic_id=p_clinic and exam_id=p_exam and id=p_report and created_by=actor;
 if not found then raise exception using errcode='42501',message='Operação indisponível';end if;
 select a.action into event_action from exames_private.audit_events a where a.clinic_id=p_clinic and a.actor_user_id=actor and a.entity_type='exam' and a.entity_id=p_exam and a.action in ('report_published','report_replaced') and a.metadata->>'report_id'=p_report::text limit 1;
 if event_action is null or r.published_at is null or r.state not in ('published','withdrawn') then raise exception using errcode='40001',message='Publicação não confirmada';end if;
 perform exames_private.require_staff(p_clinic,case when event_action='report_replaced' then 'correct' else 'publish' end);
 return jsonb_build_object('confirmed',true);
end $$;
revoke all on function exames_private.gateway_report_reconcile(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function exames_private.gateway_report_reconcile(uuid,uuid,uuid) to exames_gateway;
