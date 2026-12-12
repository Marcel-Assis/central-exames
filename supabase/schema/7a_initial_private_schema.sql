-- 7A: isolated foundation, deny by default; no seed, no browser grants.
create schema exames_private;
revoke all on schema exames_private from public, anon, authenticated;
alter default privileges in schema exames_private revoke all on tables from public, anon, authenticated;
alter default privileges in schema exames_private revoke all on sequences from public, anon, authenticated;
alter default privileges in schema exames_private revoke execute on functions from public, anon, authenticated;

create table exames_private.clinics (
 id uuid primary key default gen_random_uuid(), name text not null check (length(trim(name)) between 1 and 120),
 timezone text not null default 'America/Sao_Paulo', active boolean not null default true,
 welcome text not null default '', support text not null default '', created_at timestamptz not null default now()
);
create table exames_private.memberships (
 clinic_id uuid not null references exames_private.clinics(id),
 auth_user_id uuid not null references auth.users(id),
 display_name text not null check (length(trim(display_name)) between 1 and 120),
 role text not null check (role in ('doctor','desk','admin')), active boolean not null default true,
 created_at timestamptz not null default now(), primary key(clinic_id,auth_user_id)
);
create table exames_private.membership_permissions (
 clinic_id uuid not null, auth_user_id uuid not null,
 permission text not null check (permission in ('register','manage','publish','correct','preview','catalog','follow','history','admin')),
 primary key(clinic_id,auth_user_id,permission),
 foreign key(clinic_id,auth_user_id) references exames_private.memberships(clinic_id,auth_user_id)
);
create table exames_private.tutors (
 clinic_id uuid not null references exames_private.clinics(id), id uuid not null default gen_random_uuid(),
 cpf_lookup bytea not null check(octet_length(cpf_lookup)=32), cpf_ciphertext bytea not null check(octet_length(cpf_ciphertext)>0),
 cpf_last2 text not null check(cpf_last2 ~ '^[0-9]{2}$'), cpf_key_version integer not null default 1 check(cpf_key_version>0),
 name text check(length(name)<=120), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 version bigint not null default 1 check(version>0),
 primary key(clinic_id,id), unique(clinic_id,cpf_lookup)
);
create table exames_private.tutor_accounts (
 clinic_id uuid not null, tutor_id uuid not null, auth_user_id uuid not null references auth.users(id),
 identity_state text not null default 'pending' check(identity_state in ('pending','verified','revoked')),
 verified_at timestamptz, revoked_at timestamptz, created_at timestamptz not null default now(),
 primary key(clinic_id,tutor_id), unique(clinic_id,auth_user_id),
 foreign key(clinic_id,tutor_id) references exames_private.tutors(clinic_id,id),
 check(identity_state<>'verified' or (verified_at is not null and revoked_at is null)),
 check(identity_state<>'revoked' or revoked_at is not null)
);
create table exames_private.pets (
 clinic_id uuid not null, id uuid not null default gen_random_uuid(), tutor_id uuid not null,
 name text not null check(length(trim(name)) between 1 and 80), species text check(length(species)<=50), breed text check(length(breed)<=80),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), version bigint not null default 1 check(version>0),
 primary key(clinic_id,id), unique(clinic_id,id,tutor_id),
 foreign key(clinic_id,tutor_id) references exames_private.tutors(clinic_id,id)
);
create table exames_private.professionals (
 clinic_id uuid not null references exames_private.clinics(id), id uuid not null default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 100),
 auth_user_id uuid, active boolean not null default true, created_at timestamptz not null default now(),
 primary key(clinic_id,id), foreign key(clinic_id,auth_user_id) references exames_private.memberships(clinic_id,auth_user_id)
);
create table exames_private.laboratories (
 clinic_id uuid not null references exames_private.clinics(id), id uuid not null default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 100),
 active boolean not null default true, created_at timestamptz not null default now(), primary key(clinic_id,id)
);
create table exames_private.exam_types (
 clinic_id uuid not null references exames_private.clinics(id), id uuid not null default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 120),
 days integer not null check(days between 0 and 365), business_days boolean not null default false, active boolean not null default true,
 primary key(clinic_id,id)
);
create table exames_private.exam_rules (
 clinic_id uuid not null, id uuid not null default gen_random_uuid(), type_id uuid not null,
 professional_id uuid, laboratory_id uuid, days integer not null check(days between 0 and 365), business_days boolean not null default false,
 primary key(clinic_id,id),
 foreign key(clinic_id,type_id) references exames_private.exam_types(clinic_id,id),
 foreign key(clinic_id,professional_id) references exames_private.professionals(clinic_id,id),
 foreign key(clinic_id,laboratory_id) references exames_private.laboratories(clinic_id,id),
 check(num_nonnulls(professional_id,laboratory_id)=1),
 unique nulls not distinct(clinic_id,type_id,professional_id,laboratory_id)
);
create table exames_private.clinic_calendar (
 clinic_id uuid not null references exames_private.clinics(id), day date not null, description text not null default '', primary key(clinic_id,day)
);
create table exames_private.exams (
 clinic_id uuid not null, id uuid not null default gen_random_uuid(), tutor_id uuid not null, pet_id uuid not null, type_id uuid not null,
 protocol text not null check(length(trim(protocol)) between 1 and 64),
 requester_id uuid, executor_professional_id uuid, executor_laboratory_id uuid,
 responsible_professional_id uuid, responsible_laboratory_id uuid, created_by uuid not null,
 requested_on date not null, performed_on date, original_due_date date, due_date date,
 rule_snapshot jsonb not null check(jsonb_typeof(rule_snapshot)='object'),
 stage text not null default 'requested' check(stage in ('requested','waiting','processing','review','published','cancelled')),
 version bigint not null default 1 check(version>0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(clinic_id,id), unique(clinic_id,protocol),
 foreign key(clinic_id,pet_id,tutor_id) references exames_private.pets(clinic_id,id,tutor_id),
 foreign key(clinic_id,type_id) references exames_private.exam_types(clinic_id,id),
 foreign key(clinic_id,requester_id) references exames_private.professionals(clinic_id,id),
 foreign key(clinic_id,executor_professional_id) references exames_private.professionals(clinic_id,id),
 foreign key(clinic_id,executor_laboratory_id) references exames_private.laboratories(clinic_id,id),
 foreign key(clinic_id,responsible_professional_id) references exames_private.professionals(clinic_id,id),
 foreign key(clinic_id,responsible_laboratory_id) references exames_private.laboratories(clinic_id,id),
 foreign key(clinic_id,created_by) references exames_private.memberships(clinic_id,auth_user_id),
 check(num_nonnulls(executor_professional_id,executor_laboratory_id)<=1),
 check(num_nonnulls(responsible_professional_id,responsible_laboratory_id)=1),
 check((performed_on is null and original_due_date is null and due_date is null) or
       (performed_on is not null and original_due_date is not null and due_date is not null and performed_on>=requested_on and original_due_date>=performed_on and due_date>=performed_on)),
 check(stage not in ('processing','review','published') or performed_on is not null),
 check(stage not in ('requested','waiting') or performed_on is null)
);
create table exames_private.report_versions (
 clinic_id uuid not null, id uuid not null default gen_random_uuid(), exam_id uuid not null, version_number integer not null check(version_number>0),
 object_key text not null unique check(object_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'),
 checksum bytea not null check(octet_length(checksum)=32), bytes bigint not null check(bytes between 1 and 10485760),
 created_by uuid not null, created_at timestamptz not null default now(), published_at timestamptz, withdrawn_at timestamptz,
 state text not null default 'staged' check(state in ('staged','published','withdrawn','rejected')),
 primary key(clinic_id,id), unique(clinic_id,exam_id,version_number), unique(clinic_id,exam_id,id),
 foreign key(clinic_id,exam_id) references exames_private.exams(clinic_id,id),
 foreign key(clinic_id,created_by) references exames_private.memberships(clinic_id,auth_user_id),
 check(state<>'published' or (published_at is not null and withdrawn_at is null)),
 check(state<>'withdrawn' or (published_at is not null and withdrawn_at is not null and withdrawn_at>=published_at)),
 check(state not in ('staged','rejected') or published_at is null)
);
create unique index report_one_current on exames_private.report_versions(clinic_id,exam_id) where state='published';
create table exames_private.audit_events (
 clinic_id uuid not null references exames_private.clinics(id), id uuid not null default gen_random_uuid(), actor_user_id uuid not null,
 entity_type text not null, entity_id uuid not null, action text not null, reason text check(length(reason)<=300),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'), created_at timestamptz not null default now(),
 primary key(clinic_id,id), foreign key(clinic_id,actor_user_id) references exames_private.memberships(clinic_id,auth_user_id)
);
create table exames_private.access_events (
 clinic_id uuid not null, id uuid not null default gen_random_uuid(), exam_id uuid not null, report_version_id uuid not null,
 actor_user_id uuid not null references auth.users(id), actor_kind text not null check(actor_kind in ('tutor','staff_preview')),
 event_type text not null check(event_type in ('view','download','share')), created_at timestamptz not null default now(),
 primary key(clinic_id,id),
 foreign key(clinic_id,exam_id,report_version_id) references exames_private.report_versions(clinic_id,exam_id,id)
);
create table exames_private.idempotency_keys (
 clinic_id uuid not null, actor_user_id uuid not null, key text not null check(length(key) between 1 and 128),
 request_hash bytea not null check(octet_length(request_hash)=32), response_ref jsonb, created_at timestamptz not null default now(),
 primary key(clinic_id,actor_user_id,key), foreign key(clinic_id,actor_user_id) references exames_private.memberships(clinic_id,auth_user_id)
);
create index membership_user_idx on exames_private.memberships(auth_user_id);
create index tutor_accounts_user_idx on exames_private.tutor_accounts(auth_user_id);
create index pets_tutor_idx on exames_private.pets(clinic_id,tutor_id);
create index professionals_member_idx on exames_private.professionals(clinic_id,auth_user_id);
create unique index professionals_name_idx on exames_private.professionals(clinic_id,lower(trim(name)));
create unique index laboratories_name_idx on exames_private.laboratories(clinic_id,lower(trim(name)));
create unique index exam_types_name_idx on exames_private.exam_types(clinic_id,lower(trim(name)));
create index rules_professional_idx on exames_private.exam_rules(clinic_id,professional_id);
create index rules_laboratory_idx on exames_private.exam_rules(clinic_id,laboratory_id);
create index exams_pet_idx on exames_private.exams(clinic_id,pet_id,tutor_id);
create index exams_tutor_idx on exames_private.exams(clinic_id,tutor_id,requested_on desc);
create index exams_type_idx on exames_private.exams(clinic_id,type_id);
create index exams_requester_idx on exames_private.exams(clinic_id,requester_id);
create index exams_executor_prof_idx on exames_private.exams(clinic_id,executor_professional_id);
create index exams_executor_lab_idx on exames_private.exams(clinic_id,executor_laboratory_id);
create index exams_responsible_prof_idx on exames_private.exams(clinic_id,responsible_professional_id,due_date);
create index exams_responsible_lab_idx on exames_private.exams(clinic_id,responsible_laboratory_id,due_date);
create index exams_stage_due_idx on exames_private.exams(clinic_id,stage,due_date);
create index exams_creator_idx on exames_private.exams(clinic_id,created_by);
create index report_creator_idx on exames_private.report_versions(clinic_id,created_by);
create index audit_actor_idx on exames_private.audit_events(clinic_id,actor_user_id);
create index audit_entity_idx on exames_private.audit_events(clinic_id,entity_type,entity_id,created_at desc);
create index access_report_idx on exames_private.access_events(clinic_id,exam_id,report_version_id);
create index access_actor_idx on exames_private.access_events(actor_user_id);
-- No policies/grants for browser roles: fail closed until authenticated server API is built.
do $$
declare t record;
begin
 for t in select tablename from pg_tables where schemaname='exames_private' loop
  execute format('alter table exames_private.%I enable row level security',t.tablename);
  execute format('alter table exames_private.%I force row level security',t.tablename);
 end loop;
end $$;
revoke all on all tables in schema exames_private from public, anon, authenticated;
revoke all on all sequences in schema exames_private from public, anon, authenticated;
revoke all on all functions in schema exames_private from public, anon, authenticated;
