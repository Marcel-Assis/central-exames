# Modelo relacional — Lote 2A (especificação, não migração)
Objetivo: manter uma fonte única de dados, preservar vínculos e impedir que um tutor consulte outro. Banco dedicado, sem reutilizar Homya ou catálogo. Região proposta São Paulo (sa-east-1). Não criar recurso faturável sem aprovação.

## Entidades e invariantes
| Tabela | Campos essenciais e restrições |
|---|---|
| clinics | id UUID, nome, timezone, ativo |
| memberships | clinic_id, auth_user_id, role, ativo; PK composta; papéis doctor/desk/admin; sem edição pelo próprio usuário |
| membership_permissions | clinic_id, auth_user_id, permission; FK composta; concessão administrativa |
| tutors | clinic_id, id UUID, cpf normalizado, nome opcional, timestamps, version; UNIQUE(clinic_id,cpf); CPF nunca é PK ou segredo |
| tutor_accounts | clinic_id, tutor_id, auth_user_id, identity_state, verified_at; vínculo único por tutor e por usuário na clínica; estados pendente/verificado/revogado; acesso real somente verificado |
| pets | clinic_id, id, tutor_id, nome, espécie opcional, raça opcional, version; FK composta para tutor; nomes repetidos permitidos |
| professionals | clinic_id,id,nome,membership opcional,ativo; identidade de profissional distinta da sessão do ator |
| laboratories | clinic_id,id,nome,ativo |
| exam_types | clinic_id,id,nome,prazo inteiro não negativo,unidade útil/corrido,ativo |
| exam_rules | clinic_id,id,tipo,profissional ou laboratório opcional,prazo,unidade,marco inicial; precedência explícita; evitar empates |
| clinic_calendar | clinic_id,data,descrição; feriados e exceções |
| exams | clinic_id,id,pet_id,tutor_id,type_id,protocol,solicitante,executor,responsável,lab_id opcional,created_by,created_at,performed_at,original_due_date,due_date,status,version; FK composta pet+tutor+clínica; protocolo único por clínica |
| report_versions | clinic_id,id,exam_id,version_number,object_key,checksum,bytes,created_by,created_at,published_at,withdrawn_at,state; UNIQUE(exam_id,version_number); no máximo uma versão vigente publicada por exame |
| audit_events | clinic_id,id,actor_user_id,entity_type,entity_id,action,reason,created_at; sem edição por clientes; metadados mínimos sem CPF integral/segredos |
| access_events | clinic_id,id,exam_id,report_version_id,actor_user_id,event_type,created_at; distinguir tutor e visualização administrativa |
| idempotency_keys | clinic_id,actor_user_id,key,request_hash,response_ref,created_at; chave única por ator/clínica |

Cada relacionamento operacional deve garantir a mesma clínica com FK composta, mesmo quando UUIDs são globalmente únicos. Não armazenar arquivo em coluna de texto, nem usar CPF no caminho do arquivo. Nome do pet não identifica unicamente. Nome do tutor opcional não impede registro. Evitar duplicação de dados do tutor no exame; registrar snapshots mínimos apenas quando exigido para auditoria. Catálogo e profissionais inativos preservam histórico.

## Operações e consistência
Registrar lote: validar CPF e permissões no servidor; obter/criar tutor atomicamente; validar pet existente ou criar novo explicitamente; registrar exames individuais na mesma transação; idempotência e auditoria. Conta do tutor pode permanecer sem credencial vinculada até ativação segura.
Realização/coleta: definir marco de início, calcular data em fuso da clínica e calendário; guardar prazo original e regra aplicada. Alterar prazo com motivo auditado. Atraso derivado da data, não status persistido.
Publicação: upload privado como rascunho; validar documento e vinculação; transação publica versão vigente, registra ator e auditoria. Remoção: revogar publicação e reabrir pendência preservando prazo original. Substituição: versão nova pronta antes de troca atômica. Concorrência via expected_version e bloqueio de linha.
Busca: AND de tutor e pet vinculados, CPF exato normalizado, protocolo, filtros por profissional/lab/status/período; sem acentos e sem distinção de caixa. Índices por clínica+CPF, clínica+pet, responsável+prazo, status e protocolo; medir antes de usar trigram.
Realtime: canal autenticado ou invalidação mínima por identidade e clínica; nunca confiar no evento como autorização. Reconsultar ao reconectar.

## Permissões
Deny by default. Sem acesso anônimo a registros. Staff ativo só na própria clínica e conforme permissões; tutor com identidade verificada só vê seus pets, seus exames e versões vigentes (campos públicos da experiência, sem notas internas, histórico de retirada ou ator interno). Perfil e papéis não são editáveis pelo próprio cliente. Nenhuma escrita direta de laudos/auditoria pelo tutor. Recepção atua com identidade própria, sem impersonar médico/tutor. Visualização como tutor é leitura administrativa auditada. Dados privados em schema não exposto; decidir exposição mínima de API e políticas RLS testadas. Sem service role no navegador. Storage privado com endpoint de autorização reavaliado por leitura; não usar URL permanente. Evitar cache público.

## Autenticação e bloqueios
CPF + CPF somente em ambiente fictício; não vincula identidade real. Para produção, exigir prova de identidade e recuperação antes de entregar registros ou PDFs. Sem telefone/e-mail obrigatório conforme requisito. Contas staff individuais, sessão revogável, MFA recomendado. Nenhum dado real no GitHub ou fixture.

## Validação antes de integração
Criar banco isolado após decisão da organização e eventual custo; verificar versão e configuração da Data API. Escrever DDL e migrações versionadas, testar restrições e RLS com dois tutores e duas clínicas, testar sessão não verificada, revogada, staff inativo, upload privado, acesso ao laudo removido, concorrência e idempotência. Executar advisors e registrar resultados. Nenhuma migração executada nesta especificação.

Referências: https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/database/tables ; https://supabase.com/docs/guides/storage/security/access-control .

## Implementação 7A
DDL em supabase/schema/7a_initial_private_schema.sql; CPF normalizado não é armazenado em texto puro: HMAC lookup e ciphertext, chaves fora do banco/Git; servidor deverá validar e criptografar. Responsáveis/executores médico ou laboratório separados por FKs; regra por responsável única; etapa operacional separada da urgência, datas e prazo original coerentes. 16 tabelas no schema privado, sem acesso direto do cliente. Snapshot de regra, versão otimista e idempotência são estruturas; as operações transacionais ainda não existem. Publicação/retirada, histórico imutável, autoria e verificação da identidade serão impostos por API/transações, não só DDL. Favoritos e configuração adicional serão implementados em migração posterior. Aplicação remota inicialmente pendente.

Validação 7A — 12/12/2026: projeto yowtiubkjsrnihmyblgl, migrações remotas 20261212224846 initial_private_exam_schema e 20261212224921 restrict_default_rls_trigger_execution. 16 tabelas, 16 ENABLE/FORCE RLS, 0 grants de tabela e 0 USAGE do schema para anon/authenticated, 0 políticas permissivas. Três testes negativos de integridade aprovados (FK entre clínicas, CPF lookup duplicado, prazo negativo), fixtures revertidas; zero clínicas/tutores/pets restantes. Advisor segurança após correção: 16 INFO rls_enabled_no_policy esperados, sem WARN/ERROR; performance 21 INFO de índices ainda não utilizados em banco vazio, manter até medir. A função padrão public.rls_auto_enable() é event_trigger; revogado EXECUTE de PUBLIC/anon/authenticated sem remover trigger. Sem autenticação funcional, criptografia de CPF implementada, API, Storage, Realtime ou dados reais. Próximo: autorização servidor, transações e testes negativos com identidades fictícias. Frontend permanece demonstração anterior (84 testes históricos, não reexecutados neste lote exclusivamente SQL/docs). Não liberar produção.
