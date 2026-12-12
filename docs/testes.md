# Plano de testes
Unitários iniciais: normalização de nomes, CPF válido/inválido/repetido, busca combinada, prazo dias úteis e corridos, atraso e publicação.
Integração futura: cadastro simultâneo do mesmo CPF; pets homônimos; CPF formatado; busca sem nome; registro múltiplo e idempotente; prazo a partir de coleta; publicação sem PDF rejeitada; upload falho preserva pendência; remover reabre sem mudar prazo; versão antiga negada; recepção não altera autoria; conflito de edição; reconexão; visualização administrativa não marca leitura; tutor A não acessa B nem por URL direta; sessão revogada; arquivo inválido; tentativa de enumeração; recuperação; acesso mobile e teclado; backup/restauração.
Critérios: testes de regras, API, políticas RLS/Storage, fluxo E2E e acessibilidade antes de produção. Ver docs/execucao.md para verificações efetivamente executadas.

Lote 1B: testes adicionados para criação múltipla, novo tutor, vínculo cruzado, CPFs de demonstração, busca, exame não realizado e transições de laudo. Comando: `npm run verificar` (Node + TypeScript + Vite). Verificar resultado de CI antes de declarar aprovado.

Validação do commit 7b8e1b2 — GitHub Actions run 48462927363: 12/12 testes Node aprovados, TypeScript e build Vite aprovados (JS 65,91 kB gzip, CSS 1,43 kB gzip). npm install reportou 2 vulnerabilidades (1 baixa, 1 alta); identificar e corrigir, fixar lockfile e migrar workflow para npm ci. Testes de navegador e segurança de integração ainda pendentes. Não implantar antes de resolver pendências. https://github.com/Marcel-Assis/central-exames/actions/runs/48462927363

Lote 1C: E2E de lançamento múltiplo entre perfis, publicação/substituição/remoção, busca homônimos, isolamento de visualização demo e ausência de rolagem horizontal. Executar após build com `npm run test:e2e` e Chromium instalado. Não comprova RLS, autenticação real ou sincronização multiusuário.

Run 48463392232: 6/8 E2E, duas falhas na localização do campo Pet; corrigido nome acessível no formulário e portal. Nova execução necessária.

Lote 3A: testes de integridade de cadastros, datas, realização, prazo original, cancelamento, mudança de responsável e isolamento de mutações do adaptador; E2E ficha e jornada agendamento/realização/cancelamento. Confirmar execução do CI.

Validação final do lote 3A — commit 4e60c5b, GitHub Actions 48468873189: auditoria, testes unitários, TypeScript, build e E2E aprovados. Gestão de cadastros/exames validada em demonstração. Banco remoto permanece adiado. Próxima frente: lançamento médico mais rápido, catálogo e prazos configuráveis. https://github.com/Marcel-Assis/central-exames/actions/runs/48468873189

Lote 3B: testes de feriados, precedência, snapshot de política, tipos inativos, validação e favoritos; jornada E2E de prazo específico e lançamento consecutivo sem reaproveitar paciente.

Validação final 3B — commit b00fcb5, run 48469393626: 24/24 testes unitários, 14/14 E2E, TypeScript/build aprovados e auditoria sem vulnerabilidades detectadas. Lote 3B validado em demonstração. Próximo: painel operacional da recepção e PDFs demonstrativos. Banco remoto adiado. https://github.com/Marcel-Assis/central-exames/actions/runs/48469393626

Lote 3C: testes de prioridade, agrupamento, contagem, acompanhamento interno, integridade de prazo/estado, rejeições; E2E de fila múltipla, agrupamento e acompanhamento não exibido no portal. Confirmar resultado do CI.

3C aprovado: 30 unitários e 18 E2E. 4A: testes de PDF falso/vazio/tamanho, documento obrigatório, correções justificadas, isolamento da consulta demonstrativa, revogação de versão e nome de download. E2E inclui anexação e download. Não comprova segurança de armazenamento nem funcionamento do compartilhamento em dispositivo real.

Validação final 4A — commit 2ddd1cd, run 48474360703: testes unitários e E2E aprovados, TypeScript/build aprovados, auditoria aprovada. O fluxo de anexação, retirada justificada, substituição e download foi validado no navegador demonstrativo. Compartilhamento nativo em dispositivos reais, visualizador PDF em dispositivos reais e validação de segurança no servidor permanecem pendentes. Próximo: portal tutor, acesso demonstrativo e administração; Supabase adiado. https://github.com/Marcel-Assis/central-exames/actions/runs/48474360703

5A: testes de login/troca demo, isolamento por tutor e versão, filtros, eventos administrativos separados e E2E primeiro acesso/reentrada/consulta. CI a confirmar.

Validação final 5A — commit 2e725c8, run 48475168868: testes unitários, E2E, TypeScript/build e auditoria aprovados. Portal e troca obrigatória de senha fictícia validados em demonstração. Próximo: administração/configurações e validação UX. Sem banco, autenticação real, recuperação segura ou sincronização entre dispositivos. https://github.com/Marcel-Assis/central-exames/actions/runs/48475168868

6A: testes de responsável ativo/inativo, permissões de funcionário, indicadores, personalização, histórico e E2E de cadastro de laboratório e restrição de publicação. CI a confirmar; testes de autorização real pendentes.

6A aprovado: 42 unitários e 24 E2E. 6B: CPF, duplicidade, confirmação, cancelados/homônimos, atalhos, filtro dinâmico, estado vazio e viewport 320px. CI pendente.

6B: 27/28 E2E, falha de largura 320px Chromium; correção CSS em 6C, novo CI necessário. 6C: testes de responsabilidades distintas, CPF de login, cartão demonstrativo e regressão de largura. Roteiro manual em homologacao.md ainda não executado com usuários.

6C aprovado: 47 unitários e 30 E2E. 6D: transições, bloqueios, prazo independente, publicação direta, retirada, filtros e revisão do portal. CI pendente.

6D aprovado: 50 unitários e 32 E2E. 6E acrescenta jornada no HTML autônomo, download, verificação de ausência de HTTP e erros de página, mostrar senha, capturas reais desktop/mobile e checagem de largura; CI pendente.

Validação final 6E — commit 473626b, run 48525268073: 50/50 unitários, 34/34 E2E, build e npm audit aprovados. HTML autônomo via file:// passou em Chromium desktop e mobile emulado, sem requisições HTTP ou erros de página no cenário; download PDF validado. Artefato demo ID 16395870085, HTML 275759 bytes, SHA256 dbfaf486bd80fff863096092148b1a20213453d2019a9e83dc892084112c14b8 conferido após extração. Capturas ID 16395325544: 18 PNGs inspecionados em painéis de miniaturas (9 por viewport). Observações: recepção mobile tem lista extensa e indicadores redundantes; navegação superior comprimida no mobile; modal de lançamento requer rolagem interna e captura após escolha do exame não mostra todos os campos simultaneamente. Não detectada rolagem horizontal nas verificações automatizadas. Não confundir com auditoria WCAG ou avaliação com usuários; não testado em Safari/Firefox ou dispositivos físicos. Pacote: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395870085 ; capturas: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395325544 ; expiram em 09/01/2027. Próximo: homologação fictícia com Marcel, compactar fila/indicadores e modal se necessário. Sem implantação ou banco remoto.

Validação 7A — 12/12/2026: projeto yowtiubkjsrnihmyblgl, migrações remotas 20261212224846 initial_private_exam_schema e 20261212224921 restrict_default_rls_trigger_execution. 16 tabelas, 16 ENABLE/FORCE RLS, 0 grants de tabela e 0 USAGE do schema para anon/authenticated, 0 políticas permissivas. Três testes negativos de integridade aprovados (FK entre clínicas, CPF lookup duplicado, prazo negativo), fixtures revertidas; zero clínicas/tutores/pets restantes. Advisor segurança após correção: 16 INFO rls_enabled_no_policy esperados, sem WARN/ERROR; performance 21 INFO de índices ainda não utilizados em banco vazio, manter até medir. A função padrão public.rls_auto_enable() é event_trigger; revogado EXECUTE de PUBLIC/anon/authenticated sem remover trigger. Sem autenticação funcional, criptografia de CPF implementada, API, Storage, Realtime ou dados reais. Próximo: autorização servidor, transações e testes negativos com identidades fictícias. Frontend permanece demonstração anterior (84 testes históricos, não reexecutados neste lote exclusivamente SQL/docs). Não liberar produção.

7B: migrações 20261212225313 e 20261212225355 aplicadas. Primeira execução encontrou ambiguidade SQL da variável days, corrigida. Jornada de 15 verificações transacionais com identidades simuladas por claims locais executada; validar resultado e advisors. Não equivale a teste de sessão JWT real; gateway pendente.

Validação 7B — migrações 20261212225313 e 20261212225355 aplicadas no projeto central-exames. Teste SQL: 15/15 verificações, incluindo idempotência, conflito de chave, duplicidade, pet de outro tutor, rollback integral, prazo, versão desatualizada, ator, clínica e funcionário inativo; zero clínicas, exames, eventos e usuários restantes após rollback. Claims locais simuladas em conexão privilegiada, não autenticação JWT real nem teste concorrente multi-conexão. 4 funções privadas SECURITY INVOKER, 0 grants EXECUTE para anon/authenticated/service_role, 16 INFO RLS sem políticas esperados, 0 WARN/ERROR do advisor. CI 49036895844 aprovado (inclui testes de CPF e regressão demo). Sem gateway, chaves reais, credenciais, dados clínicos, Storage ou integração frontend. Próximo: gateway com verificação de JWT/sessão, papel servidor mínimo, gestão de chaves, consultas projetadas; autenticação e identidade real antes de produção. https://github.com/Marcel-Assis/central-exames/actions/runs/49036895844
