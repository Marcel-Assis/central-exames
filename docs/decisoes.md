# Registro de decisões
- D01 aprovada: desenvolvimento pelo ChatGPT, sem Claude; documentação viva.
- D02 aprovada: um site, dois ambientes (administrativo e tutor), uma base sincronizada.
- D03 aprovada: CPF login; CPF provisório somente em demo; troca obrigatória; sem QR, telefone/e-mail obrigatório ou senha individual impressa.
- D04 aprovada: médico com mínimo preenchimento; recepção operacional completa; funções autorizadas não excluídas do médico.
- D05 aprovada: busca cruzada tutor/pet, ficha unificada, visualização administrativa, remoção/substituição de PDF.
- D06 proposta: React/TypeScript + Supabase + Cloudflare, projeto independente.
- D07 pendente: prova de identidade e recuperação reais, domínio, prazos e permissões finais, calendário, retenção.
- D08 técnica: protótipo HTML/CSS/JS sem dependências antes do scaffold React; dados fictícios apenas em memória. Repositório encontrado público; não alterar visibilidade sem pedido.

- D09 técnica: React/TS com Vite e CSS próprio, sem biblioteca de componentes ou roteador nesta fase. Protótipo legado preservado. Dados estritamente fictícios, seleção de conta demo em vez de autenticação simulada enganosa.

- D10 técnica: Playwright Chromium em desktop e viewport mobile, apenas jornadas críticas, um worker; dependências diretas fixadas e auditoria bloqueante. O navegador de teste não equivale a validar dispositivos reais.

- D11 proposta: banco Supabase exclusivo em sa-east-1, sem reutilizar projetos de outros produtos; organização e eventual custo devem ser confirmados antes de criação. Modelo relacional detalhado em modelo-dados.md.

- D12 aprovada: adiar configuração do banco remoto; avançar com dados fictícios e abstração de persistência. Não criar recurso faturável nem alterar projetos existentes. Supabase continua candidato para integração posterior.

- D13 técnica: adaptador de repositório de sessão em memória, sem localStorage nem CPF real. Alterações de cadastro preservam IDs; CPF e vínculo não são editáveis nessa entrega. Motivos obrigatórios em alteração de prazo, responsável e cancelamento.

- D14 técnica: regra específica do responsável prevalece sobre tipo; prazo em dias úteis exclui sábados/domingos e datas sem expediente cadastradas, sem feriados automáticos. Capturar política no registro, não recalcular histórico. Favoritos não selecionam exames automaticamente; repetição de tipos exige ação, paciente sempre confirmado novamente. Permissões de configuração são demonstrativas.

- D15 técnica: fila padrão Todos para manter busca histórica; prioridade por situação e prazo. Múltiplas pendências agrupadas pelo ID do tutor, não nome. Acompanhamento é ação interna explícita, sem integração de mensagens. Indicadores globais não variam com busca. Histórico não inclui ainda configurações/acessos e não equivale a auditoria de produção.

- D16 técnica: PDFs fictícios em Blob em memória; limite 10 MB por arquivo e 50 MB por sessão (vigentes), sem persistência. Substituição atômica no estado local, retirada imediata da versão vigente, histórico de metadados sem bytes antigos. Prévia nativa e compartilhamento condicional, sem API externa. Validação superficial não garante segurança de PDF; produção exige validação no servidor e acesso autorizado.

- D17 técnica: primeiro acesso exclusivamente fictício, senha demo- armazenada em memória para testar fluxo, sem reutilizar em produção. Sem recuperação real. Eventos de abertura de laudo e solicitação de download não provam leitura humana/entrega; consulta administrativa separada; nova versão reinicia indicadores.

- D18 técnica: administração demonstrativa separada, responsáveis não são apagados, nomes são chaves estáveis até migração para IDs; permissões individuais simuladas por funcionário, sem login de equipe ou segurança real; personalização textual sem upload de marca. Fuso permanece São Paulo.

- D19 técnica: alertar repetição no mesmo dia do mesmo pet/tipo/responsável, permitir repetição intencional confirmada; não bloquear exames diferentes ou homônimos. Interface compacta e atalhos desktop sem ações destrutivas. Testar a 320px; não declarar conformidade WCAG sem auditoria.

- D20 técnica: solicitante/executor opcionais quando desconhecidos; médico logado preenche solicitante por padrão, recepção não presume autoria; responsável pelo laudo separado, ator de registro preservado. Cartão imprimível sem endereço inventado, marcado como não distribuível até URL e acesso seguro. Homologação de requisitos separa demonstração de produção.

- D21 técnica: etapa operacional independente da urgência calculada. Solicitado -> espera opcional -> processamento; revisão opcional com retorno motivado; publicação direta após realização para minimizar cliques; retirada retorna revisão. Cancelamento terminal. Motivo obrigatório na mudança manual de etapa. Prazo não muda em mudança de etapa. Sem exigir atualização manual de cada exame quando laudo já estiver pronto.

- D22 técnica: demo distribuível em HTML autônomo gerado do mesmo build e testado via file://. Não implantar publicamente, não persistir dados, não usar informações reais; artefatos do CI expiram em 30 dias. Evidência visual automatizada não substitui inspeção humana ou teste em dispositivos físicos.

- D23 aprovada: retomar integração no projeto exclusivo central-exames da segunda conta, sem alterar outros projetos. Técnica: schema exames_private sem grants de cliente e RLS forçada, fail closed até API autorizada. CPF lookup HMAC e ciphertext, sem CPF em texto puro. Migração remota via MCP; SQL versionado antes de aplicar. Permissões funcionais e identidade segura permanecem pendentes.

Validação 7A — 12/12/2026: projeto yowtiubkjsrnihmyblgl, migrações remotas 20261212224846 initial_private_exam_schema e 20261212224921 restrict_default_rls_trigger_execution. 16 tabelas, 16 ENABLE/FORCE RLS, 0 grants de tabela e 0 USAGE do schema para anon/authenticated, 0 políticas permissivas. Três testes negativos de integridade aprovados (FK entre clínicas, CPF lookup duplicado, prazo negativo), fixtures revertidas; zero clínicas/tutores/pets restantes. Advisor segurança após correção: 16 INFO rls_enabled_no_policy esperados, sem WARN/ERROR; performance 21 INFO de índices ainda não utilizados em banco vazio, manter até medir. A função padrão public.rls_auto_enable() é event_trigger; revogado EXECUTE de PUBLIC/anon/authenticated sem remover trigger. Sem autenticação funcional, criptografia de CPF implementada, API, Storage, Realtime ou dados reais. Próximo: autorização servidor, transações e testes negativos com identidades fictícias. Frontend permanece demonstração anterior (84 testes históricos, não reexecutados neste lote exclusivamente SQL/docs). Não liberar produção.

## Lote 7B — núcleo transacional privado
Funções SECURITY INVOKER em exames_private sem grants de cliente: require_staff, compute_due, register_batch, change_exam. Exigem ator auth.uid e permissão ativa; gateway futuro deve verificar JWT, sessão e estabelecer claim local na transação, não confiar no corpo HTTP. Registro em lote, chave idempotente, bloqueio de tutor/pet, validação de vínculos, snapshot prazo, versão otimista e auditoria. Módulo server/cpf.mjs valida CPF, HMAC SHA256 por clínica e AES-256-GCM com chaves distintas fornecidas pelo servidor; ainda não conectado ao gateway, sem segredos configurados. SQL versionado antes da aplicação. Sem RPC público, sem usuários reais, sem implantação. CI e testes remotos pendentes. Próximo: gateway autenticado e configuração de chaves/identidade, consultas projetadas e Storage.

## Lote 7C — fronteira autenticada e projeções privadas
Papel exames_gateway NOLOGIN/NOBYPASSRLS sem grants de tabela; apenas quatro wrappers SECURITY DEFINER privados, search_path fixo, checagem auth.uid, sessão auth.sessions, bloqueio/anonimato/revogação e MFA AAL2 da equipe, delegação às transações 7B. Projeção staff na clínica e tutor exclusivamente vinculado/verificado, sem CPF/ciphertext/atores internos/chaves de objetos. Handler HTTP server/gateway.mjs valida bearer no Auth /user antes de decodificar claims, limita corpo, exige MFA staff, protege CPF, usa comandos parametrizados e respostas no-store/erros genéricos. Adaptador recebe pool pg compatível; não há driver, login, segredos, servidor implantado nem chamadas JWT reais. O futuro login deverá poder SET ROLE somente para exames_gateway; jamais usar postgres/service_role no gateway. Não há endpoint público ou dados reais. SQL e testes versionados; aplicação remota e CI pendentes.

## Lote 7D/8A — Storage privado e tamanho dos laudos
Marcel decidiu não impor limite de tamanho por PDF. Removidas as restrições arbitrárias de 10 MiB por documento e 50 MiB por sessão da demonstração; banco aceita qualquer tamanho positivo bigint, bucket herda limite global do plano (Free atualmente até 50 MB, configuração real a verificar no painel), sem limite adicional por bucket. Limites físicos do navegador, transporte e provedor continuam aplicáveis; não compactar nem alterar PDFs. Bucket privado central-exames-laudos, MIME PDF, política restritiva bloqueia clientes diretos. Funções privadas de staging/finalize/withdraw/read com sessão, permissão, versão otimista, integridade e auditoria; finalize exige arquivo presente e verificação de hash/scanner pelo servidor. Sem rota HTTP para PDFs, sem upload real e sem scanner instalado. Papel exames_api_login NOLOGIN sem senha, SET exclusivo para gateway; segredos e driver ainda pendentes. Código e SQL versionados; CI e verificação remota pendentes. Não utilizar dados reais.
