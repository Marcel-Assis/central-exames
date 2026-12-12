# Roadmap
0. Requisitos, regras, UX, arquitetura e segurança — consolidado.
1. Interfaces navegáveis: 1A protótipo local de fluxos; 1B scaffold React/TS, design, testes de navegador e ajustes. 
2. Banco isolado, migrações, permissões, autenticação demo e testes RLS.
3. Cadastros, busca cruzada, exames e prazos com persistência.
4. PDFs privados, publicação, remoção, substituição e auditoria.
5. Portal tutor, compartilhamento nativo e sincronização/reconexão.
6. Gestão de permissões, indicadores, acessibilidade e piloto fictício.
7. Resolver prova de identidade/recuperação, revisar segurança e privacidade, testar restauração, autorização clínica e implantação. Sem dados reais antes dos gates.
Depois: laboratório, logística, e-mail, notificações e integrações conforme retorno do piloto.

Atualização 1B: scaffold e fluxos iniciais implementados; validação CI, lockfile e teste visual continuam abertos.

Validação do commit 7b8e1b2 — GitHub Actions run 48462927363: 12/12 testes Node aprovados, TypeScript e build Vite aprovados (JS 65,91 kB gzip, CSS 1,43 kB gzip). npm install reportou 2 vulnerabilidades (1 baixa, 1 alta); identificar e corrigir, fixar lockfile e migrar workflow para npm ci. Testes de navegador e segurança de integração ainda pendentes. Não implantar antes de resolver pendências. https://github.com/Marcel-Assis/central-exames/actions/runs/48462927363

Lote 1C: correção de dependências e E2E adicionados; confirmar CI e versionar lockfile antes de banco.

Lote 1C: lockfile versionado e seleção de pet corrigida; aguarda nova validação E2E.

## Ordem revisada — decisão D12
1C e 2A concluídos. Lote 2B (provisionamento, migrações e RLS) adiado. Avançar com lote 3 demonstrativo: cadastros completos, busca, prazos e gestão de exames; depois lote 4 demonstrativo de PDFs e lote 5 portal, com interfaces desacopladas do banco. Validar em testes automatizados; não usar dados reais. Integração remota, autenticação segura, storage privado, sincronização e segurança final serão retomados após autorização para configurar banco. Não tratar funcionalidades locais como produção.

Lote 3A: gestão de cadastros e exames em memória implementada; validar CI. Banco permanece adiado. Próximos: melhorias de velocidade do lançamento, catálogo configurável, PDFs demonstrativos.

Validação final do lote 3A — commit 4e60c5b, GitHub Actions 48468873189: auditoria, testes unitários, TypeScript, build e E2E aprovados. Gestão de cadastros/exames validada em demonstração. Banco remoto permanece adiado. Próxima frente: lançamento médico mais rápido, catálogo e prazos configuráveis. https://github.com/Marcel-Assis/central-exames/actions/runs/48468873189

Lote 3B: lançamento rápido e configurações demonstrativas implementados; CI a confirmar. Próximo: painel operacional e PDF demonstrativo, sem provisionamento externo.

Validação final 3B — commit b00fcb5, run 48469393626: 24/24 testes unitários, 14/14 E2E, TypeScript/build aprovados e auditoria sem vulnerabilidades detectadas. Lote 3B validado em demonstração. Próximo: painel operacional da recepção e PDFs demonstrativos. Banco remoto adiado. https://github.com/Marcel-Assis/central-exames/actions/runs/48469393626

Lote 3C: painel de recepção e histórico demonstrativo implementados, aguarda CI. Próximo: PDF demonstrativo, portal e validações; banco permanece adiado.

3C validado. Lote 4A: PDF em memória implementado; CI pendente. Próximo portal e acesso demonstrativo. Banco, storage privado e sincronização real seguem adiados.

Validação final 4A — commit 2ddd1cd, run 48474360703: testes unitários e E2E aprovados, TypeScript/build aprovados, auditoria aprovada. O fluxo de anexação, retirada justificada, substituição e download foi validado no navegador demonstrativo. Compartilhamento nativo em dispositivos reais, visualizador PDF em dispositivos reais e validação de segurança no servidor permanecem pendentes. Próximo: portal tutor, acesso demonstrativo e administração; Supabase adiado. https://github.com/Marcel-Assis/central-exames/actions/runs/48474360703

5A: portal e acesso demonstrativo implementados, aguarda CI. Próximo administração/configurações e UX. Autenticação real, armazenamento remoto e sincronização adiados.

Validação final 5A — commit 2e725c8, run 48475168868: testes unitários, E2E, TypeScript/build e auditoria aprovados. Portal e troca obrigatória de senha fictícia validados em demonstração. Próximo: administração/configurações e validação UX. Sem banco, autenticação real, recuperação segura ou sincronização entre dispositivos. https://github.com/Marcel-Assis/central-exames/actions/runs/48475168868

6A: administração demonstrativa implementada; CI pendente. Próximo: UX, revisão das lacunas, validação de fluxos e preparação para integração futura, sem banco configurado.

6A validado. 6B refinamento operacional implementado; CI pendente. Revisão de lacunas e homologação demonstrativa a seguir. Banco/produção adiados.

6C: revisão RF01–RF24 em homologacao.md, correções locais e cartão genérico; aguarda CI. Estados completos, teste manual, infraestrutura e gates de produção ainda pendentes.

6C validado. 6D: etapas operacionais e filtros implementados; CI pendente. Próximo: inspeção visual e pacote de demonstração; banco continua adiado.

6D validado. 6E: empacotamento autônomo, teste de arquivo local e geração de capturas implementados; CI e inspeção humana pendentes. Sem banco remoto/deploy.

Validação final 6E — commit 473626b, run 48525268073: 50/50 unitários, 34/34 E2E, build e npm audit aprovados. HTML autônomo via file:// passou em Chromium desktop e mobile emulado, sem requisições HTTP ou erros de página no cenário; download PDF validado. Artefato demo ID 16395870085, HTML 275759 bytes, SHA256 dbfaf486bd80fff863096092148b1a20213453d2019a9e83dc892084112c14b8 conferido após extração. Capturas ID 16395325544: 18 PNGs inspecionados em painéis de miniaturas (9 por viewport). Observações: recepção mobile tem lista extensa e indicadores redundantes; navegação superior comprimida no mobile; modal de lançamento requer rolagem interna e captura após escolha do exame não mostra todos os campos simultaneamente. Não detectada rolagem horizontal nas verificações automatizadas. Não confundir com auditoria WCAG ou avaliação com usuários; não testado em Safari/Firefox ou dispositivos físicos. Pacote: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395870085 ; capturas: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395325544 ; expiram em 09/01/2027. Próximo: homologação fictícia com Marcel, compactar fila/indicadores e modal se necessário. Sem implantação ou banco remoto.

7A retomado: DDL privado versionado, aplicação e validação remota pendentes; próximo API transacional, auth/RLS de negócio e storage privado. Demo anterior preservada.

Validação 7A — 12/12/2026: projeto yowtiubkjsrnihmyblgl, migrações remotas 20261212224846 initial_private_exam_schema e 20261212224921 restrict_default_rls_trigger_execution. 16 tabelas, 16 ENABLE/FORCE RLS, 0 grants de tabela e 0 USAGE do schema para anon/authenticated, 0 políticas permissivas. Três testes negativos de integridade aprovados (FK entre clínicas, CPF lookup duplicado, prazo negativo), fixtures revertidas; zero clínicas/tutores/pets restantes. Advisor segurança após correção: 16 INFO rls_enabled_no_policy esperados, sem WARN/ERROR; performance 21 INFO de índices ainda não utilizados em banco vazio, manter até medir. A função padrão public.rls_auto_enable() é event_trigger; revogado EXECUTE de PUBLIC/anon/authenticated sem remover trigger. Sem autenticação funcional, criptografia de CPF implementada, API, Storage, Realtime ou dados reais. Próximo: autorização servidor, transações e testes negativos com identidades fictícias. Frontend permanece demonstração anterior (84 testes históricos, não reexecutados neste lote exclusivamente SQL/docs). Não liberar produção.

## Lote 7B — núcleo transacional privado
Funções SECURITY INVOKER em exames_private sem grants de cliente: require_staff, compute_due, register_batch, change_exam. Exigem ator auth.uid e permissão ativa; gateway futuro deve verificar JWT, sessão e estabelecer claim local na transação, não confiar no corpo HTTP. Registro em lote, chave idempotente, bloqueio de tutor/pet, validação de vínculos, snapshot prazo, versão otimista e auditoria. Módulo server/cpf.mjs valida CPF, HMAC SHA256 por clínica e AES-256-GCM com chaves distintas fornecidas pelo servidor; ainda não conectado ao gateway, sem segredos configurados. SQL versionado antes da aplicação. Sem RPC público, sem usuários reais, sem implantação. CI e testes remotos pendentes. Próximo: gateway autenticado e configuração de chaves/identidade, consultas projetadas e Storage.

7B: migrações 20261212225313 e 20261212225355 aplicadas. Primeira execução encontrou ambiguidade SQL da variável days, corrigida. Jornada de 15 verificações transacionais com identidades simuladas por claims locais executada; validar resultado e advisors. Não equivale a teste de sessão JWT real; gateway pendente.

Validação 7B — migrações 20261212225313 e 20261212225355 aplicadas no projeto central-exames. Teste SQL: 15/15 verificações, incluindo idempotência, conflito de chave, duplicidade, pet de outro tutor, rollback integral, prazo, versão desatualizada, ator, clínica e funcionário inativo; zero clínicas, exames, eventos e usuários restantes após rollback. Claims locais simuladas em conexão privilegiada, não autenticação JWT real nem teste concorrente multi-conexão. 4 funções privadas SECURITY INVOKER, 0 grants EXECUTE para anon/authenticated/service_role, 16 INFO RLS sem políticas esperados, 0 WARN/ERROR do advisor. CI 49036895844 aprovado (inclui testes de CPF e regressão demo). Sem gateway, chaves reais, credenciais, dados clínicos, Storage ou integração frontend. Próximo: gateway com verificação de JWT/sessão, papel servidor mínimo, gestão de chaves, consultas projetadas; autenticação e identidade real antes de produção. https://github.com/Marcel-Assis/central-exames/actions/runs/49036895844

## Lote 7C — fronteira autenticada e projeções privadas
Papel exames_gateway NOLOGIN/NOBYPASSRLS sem grants de tabela; apenas quatro wrappers SECURITY DEFINER privados, search_path fixo, checagem auth.uid, sessão auth.sessions, bloqueio/anonimato/revogação e MFA AAL2 da equipe, delegação às transações 7B. Projeção staff na clínica e tutor exclusivamente vinculado/verificado, sem CPF/ciphertext/atores internos/chaves de objetos. Handler HTTP server/gateway.mjs valida bearer no Auth /user antes de decodificar claims, limita corpo, exige MFA staff, protege CPF, usa comandos parametrizados e respostas no-store/erros genéricos. Adaptador recebe pool pg compatível; não há driver, login, segredos, servidor implantado nem chamadas JWT reais. O futuro login deverá poder SET ROLE somente para exames_gateway; jamais usar postgres/service_role no gateway. Não há endpoint público ou dados reais. SQL e testes versionados; aplicação remota e CI pendentes.

Validação 7C — migração 20261212225833 private_gateway_boundary aplicada. 15 verificações SQL aprovadas sob SET LOCAL ROLE exames_gateway com identidades e sessões fictícias (grant SET temporário ao postgres revertido, nenhuma conta/sessão/clínica/exame remanescente). 9 funções privadas, 4 wrappers SECURITY DEFINER com acesso exclusivo pelo papel NOLOGIN, 0 EXECUTE para anon/authenticated/service_role; advisor 16 INFO esperados, sem WARN/ERROR. CI 49037391838 aprovado incluindo 4 testes de gateway com Auth/pool simulados e regressão da demo. Verificação /auth/v1/user real, token e MFA emitidos por Auth, login DB dedicado, driver/pool, configuração de segredos, rate limiting, execução HTTP e teste integrado real pendentes. A API é código ainda não implantado, sem URL pública. Próximo: provisionar conexão dedicada com segredo fora do Git, configurar Auth e chaves, teste de ponta a ponta com contas fictícias; depois integração do frontend e Storage. Não usar dados reais. https://github.com/Marcel-Assis/central-exames/actions/runs/49037391838

## Lote 7D/8A — Storage privado e tamanho dos laudos
Marcel decidiu não impor limite de tamanho por PDF. Removidas as restrições arbitrárias de 10 MiB por documento e 50 MiB por sessão da demonstração; banco aceita qualquer tamanho positivo bigint, bucket herda limite global do plano (Free atualmente até 50 MB, configuração real a verificar no painel), sem limite adicional por bucket. Limites físicos do navegador, transporte e provedor continuam aplicáveis; não compactar nem alterar PDFs. Bucket privado central-exames-laudos, MIME PDF, política restritiva bloqueia clientes diretos. Funções privadas de staging/finalize/withdraw/read com sessão, permissão, versão otimista, integridade e auditoria; finalize exige arquivo presente e verificação de hash/scanner pelo servidor. Sem rota HTTP para PDFs, sem upload real e sem scanner instalado. Papel exames_api_login NOLOGIN sem senha, SET exclusivo para gateway; segredos e driver ainda pendentes. Código e SQL versionados; CI e verificação remota pendentes. Não utilizar dados reais.

Validação parcial 7D/8A — migração 20261212230546 aplicada, bucket privado central-exames-laudos confirmado file_size_limit NULL e MIME application/pdf. Restrição SQL bytes>0, sem teto artificial. 10 testes SQL aprovados: staging de metadados 12 MiB, tamanho zero, falta de objeto, conflito de versão, rascunho inacessível, chave de objeto e permissões/retirada sobre metadados fictícios; não houve upload ou publicação real de arquivo. Zero objetos, versões e usuários após rollback. CI 49038108068 aprovado: 57/57 unitários (inclui Blob fictício de mais de 12 MiB), 34/34 E2E, build e auditoria aprovados. Advisor 16 INFO esperados, sem WARN/ERROR. exames_api_login e exames_gateway NOLOGIN/NOBYPASSRLS. Decisão: sem limite por laudo ou sessão imposto pela aplicação; respeitar limites técnicos do provedor/plano (Free até 50 MB por arquivo, valor global efetivo não verificado), transporte e memória. Não comprimir. Runtime, credenciais, scanner, upload real, autenticação real e integração frontend ainda pendentes; nenhuma publicação clínica permitida. https://github.com/Marcel-Assis/central-exames/actions/runs/49038108068
