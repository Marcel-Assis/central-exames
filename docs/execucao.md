# Documento vivo de execução
Estado: Lote 0 consolidado no GitHub. Lote 1A: primeira interface navegável com dados fictícios em memória; não há autenticação, upload real, persistência, sincronização entre dispositivos ou deploy. Lote 1B ainda pendente.
Verificação nesta entrega: nove asserções das funções de domínio avaliadas durante geração; testes Node incluídos para reprodução, ainda não executados em Node; teste visual/navegador pendente.
Próximo passo: validar protótipo com navegador, implementar scaffold React/TS e testes automatizados; depois banco exclusivo de desenvolvimento. Não usar projetos Supabase existentes de outros produtos.
Bloqueios de produção: identidade inicial e recuperação seguras, autorização da clínica, política de retenção, domínio e configuração. Repositório público; nenhum dado real ou segredo.

## Lote 1B — scaffold e fluxos React
Adicionados Vite, React/TS, CSS responsivo, busca cruzada, filtros, cadastro progressivo de demonstração, seleção múltipla, prazos, visão administrativa do tutor e simulação de remoção/substituição. Estado único em memória; não é sincronização entre dispositivos. Login de produção, PDF real, compartilhamento, persistência, configurações, ficha cadastral completa e auditoria persistente ainda pendentes. Testes de domínio adicionais incluídos. Instalação local bloqueada por DNS da registry npm; build, lockfile e teste de navegador pendentes. Workflow de verificação inicial proposto nesta entrega; verificar execução no GitHub. Próximo passo: confirmar CI, gerar lockfile e concluir validação visual antes de integrar banco isolado.

Validação do commit 7b8e1b2 — GitHub Actions run 48462927363: 12/12 testes Node aprovados, TypeScript e build Vite aprovados (JS 65,91 kB gzip, CSS 1,43 kB gzip). npm install reportou 2 vulnerabilidades (1 baixa, 1 alta); identificar e corrigir, fixar lockfile e migrar workflow para npm ci. Testes de navegador e segurança de integração ainda pendentes. Não implantar antes de resolver pendências. https://github.com/Marcel-Assis/central-exames/actions/runs/48462927363

## Lote 1C — validação de navegador e dependências
Vite atualizado para 7.3.8, versão corrigida na linha 7.3 conforme advisories; Playwright 1.65.2 fixado para E2E Chromium desktop/mobile em ambiente demo. CI agora executa auditoria e testes de fluxo. Lockfile gerado pelo primeiro runner e deve ser versionado após obtenção; depois CI usará npm ci. Resultado ainda pendente de verificação. Não houve alteração de banco ou implantação.

Validação a7a7a96, run 48463392232: auditoria passou, 12 testes unitários e build passaram, 6/8 E2E passaram. As duas falhas ocorreram na localização exata do seletor Pet. Correção: nome acessível explícito em selects, lockfile obtido do runner e conferido contra package.json, npm ci obrigatório e Chromium headless shell para reduzir downloads. Nova validação pendente. Nenhuma implantação.

## Lote 2A — preparação de dados
Modelo relacional e invariantes documentados em docs/modelo-dados.md, incluindo isolamento por clínica, vínculo tutor/pet, permissões, versões, idempotência e auditoria. Consultados projetos existentes: não existe projeto dedicado. Nenhum recurso criado, nenhum SQL aplicado. Próximo: confirmar resultado do CI 48464755022; confirmar organização/custo antes de provisionar projeto isolado; implementar e testar migrações e RLS. Não confundir modelo com banco executado.

Validação final 1C — commit e62efe1, run 48464755022: npm ci, auditoria, testes unitários, TypeScript, build e oito cenários E2E (desktop/mobile) aprovados. Lockfile versionado. Lote 1C encerrado. Lote 2A especificado; aguarda projeto de desenvolvimento exclusivo, organização/custo e migrações. https://github.com/Marcel-Assis/central-exames/actions/runs/48464755022

## Direção atual — desenvolvimento sem banco remoto
O Supabase informou limite de dois projetos gratuitos ativos; a criação de central-exames foi recusada, sem recurso criado ou cobrança. Marcel decidiu adiar a configuração do banco. Não pausar, excluir, reutilizar ou alterar projetos existentes. Próximo lote: completar funcionalidades do MVP em ambiente demonstrativo com dados fictícios, camada de repositório desacoplada e persistência local opcional para testes (sem dados reais). Autenticação demonstrativa não comprova identidade; integração, RLS, armazenamento privado e sincronização multiusuário ficam pendentes. Retomar banco apenas após autorização explícita. Última validação de código: 12/12 unitários, 8/8 E2E, build aprovado, auditoria sem vulnerabilidades detectadas.

## Lote 3A — gestão de cadastros e exames (demo)
Ficha unificada de tutor/pets, edição de nomes, espécie e raça, histórico de exames, filtro por período, confirmação de realização, alteração de prazo/responsável com motivo, cancelamento, histórico interno e bloqueio de publicação antes da realização. Adaptador de repositório em memória com cópias defensivas; não persiste após recarga nem entre dispositivos. Sem Supabase. Testes unitários e E2E adicionados, CI ainda a confirmar. Próximo: concluir validação e ampliar fluxo de lançamento, catálogo/prazos e ficha; depois PDFs demonstrativos. Não usar dados reais.

Revisão estática do lote 3A: corrigidos tipos opcionais de espécie/raça/eventos do pet e extraído Modal compartilhado para evitar dependência circular. CI a confirmar.

Validação final do lote 3A — commit 4e60c5b, GitHub Actions 48468873189: auditoria, testes unitários, TypeScript, build e E2E aprovados. Gestão de cadastros/exames validada em demonstração. Banco remoto permanece adiado. Próxima frente: lançamento médico mais rápido, catálogo e prazos configuráveis. https://github.com/Marcel-Assis/central-exames/actions/runs/48468873189

## Lote 3B — lançamento rápido, catálogo e prazos
Favoritos por responsável, busca de tipos, repetição explícita de últimos tipos por perfil e salvar/lançar outro sem reutilizar paciente; catálogo editável com ativação/inativação, prazo padrão e exceção por responsável, feriados manuais, dias úteis/corridos. Política de prazo capturada no registro; exames agendados usam a política capturada quando realizados, alterações de catálogo não recalculam prazos. Configuração em memória; permissões reais, calendários oficiais, métricas de velocidade e banco permanecem pendentes. CI a confirmar.

Validação final 3B — commit b00fcb5, run 48469393626: 24/24 testes unitários, 14/14 E2E, TypeScript/build aprovados e auditoria sem vulnerabilidades detectadas. Lote 3B validado em demonstração. Próximo: painel operacional da recepção e PDFs demonstrativos. Banco remoto adiado. https://github.com/Marcel-Assis/central-exames/actions/runs/48469393626

## Lote 3C — painel operacional da recepção
Fila priorizada (atrasados, hoje, no prazo, aguardando realização, disponíveis, cancelados), filtros rápidos de pendências/urgência/tutores com múltiplos exames em aberto, agrupamento por responsável (inclui laboratório demo) ou tutor, indicadores calculados antes da busca, registro interno de acompanhamento sem envio de mensagem nem mudança de prazo, histórico pesquisável de eventos de exame/cadastro e acompanhamentos. Novos eventos recebem timestamp; eventos antigos sem data são identificados como tal. Painel médico mantém fluxo existente. Sem persistência após recarga, sem autenticação real, sem trilha inviolável. CI pendente. Próximo: PDFs demonstrativos e portal do tutor.

Validação 3C — run 48471299354: 30/30 unitários, 18/18 E2E, build aprovado, npm audit sem vulnerabilidades detectadas. Lote 3C concluído.

## Lote 4A — PDF demonstrativo em memória
Anexação local de PDF fictício, exemplo gerado sem dados clínicos, validação básica de extensão/tipo/tamanho/cabeçalho/EOF, prévia no visualizador nativo, confirmação de paciente, publicação, substituição e retirada com motivo; versões antigas mantêm metadados sem bytes. Download original com nome padronizado e compartilhamento de arquivo se suportado (fallback download). Limite 10 MB/arquivo e 50 MB de documentos vigentes na sessão. Nenhum upload remoto, autenticação real, antivírus, validação estrutural completa, revogação de cópias ou persistência. CI pendente. Próximo: portal do tutor, acesso demonstrativo e administração. Banco continua adiado.

Revisão de regressão: cenário anterior de retirada atualizado para preencher motivo obrigatório. Validar CI do commit corretivo.

Validação final 4A — commit 2ddd1cd, run 48474360703: testes unitários e E2E aprovados, TypeScript/build aprovados, auditoria aprovada. O fluxo de anexação, retirada justificada, substituição e download foi validado no navegador demonstrativo. Compartilhamento nativo em dispositivos reais, visualizador PDF em dispositivos reais e validação de segurança no servidor permanecem pendentes. Próximo: portal tutor, acesso demonstrativo e administração; Supabase adiado. https://github.com/Marcel-Assis/central-exames/actions/runs/48474360703

## Lote 5A — portal tutor demonstrativo
Login CPF e senha provisória CPF apenas com contas fictícias, troca obrigatória para senha iniciada em demo-, nova entrada com senha pessoal fictícia, saída e ajuda de recuperação sem simular recuperação segura. Credenciais de demonstração em memória, não usar senhas reais; não é autenticação. Portal cronológico com filtros por pet e situação, versões atualizadas/revisão, protocolo e data. Registro local de abertura do painel de laudo, solicitação de download e compartilhamento retornado pelo navegador, separados por versão e ator; visualização administrativa não marca leitura. Não comprova leitura do PDF ou entrega do download. Recepção vê indicadores da versão vigente. CI pendente. Próximo: administração e validação UX, sem banco remoto.

Revisão 5A: gravação de eventos fora do updater React (evita efeitos colaterais na renderização); ações assíncronas revalidam versão contra estado mais recente. CI do commit corretivo pendente.

Validação final 5A — commit 2e725c8, run 48475168868: testes unitários, E2E, TypeScript/build e auditoria aprovados. Portal e troca obrigatória de senha fictícia validados em demonstração. Próximo: administração/configurações e validação UX. Sem banco, autenticação real, recuperação segura ou sincronização entre dispositivos. https://github.com/Marcel-Assis/central-exames/actions/runs/48475168868

## Lote 6A — administração demonstrativa
Área administrativa com responsáveis (profissionais/laboratórios) ativos/inativos, integração a lançamento, atribuição e regras de prazo; funcionários por perfil, vínculo médico e permissões operacionais individuais aplicadas na interface e nos handlers locais; seleção de funcionário demo; personalização de nome, mensagem e orientação de contato do portal; indicadores de exames e consultas; histórico ampliado com configurações e acessos. Nome do responsável ainda é chave estável no protótipo, sem renomear; IDs reais serão adotados na integração. Administração aberta exclusivamente para demo; não constitui controle de acesso de servidor. Sem novos serviços ou dependências. CI pendente. Próximo: UX, testes de regressão e revisão das lacunas do MVP.

Revisão 6A: bloquear desativação de responsável com funcionário médico ativo vinculado e preservar pelo menos um responsável ativo; evita atribuição automática indevida. Teste unitário adicional; CI pendente.

Validação 6A — run 48476002182: 42/42 unitários, 24/24 E2E, build aprovado, zero vulnerabilidades detectadas pelo npm.

## Lote 6B — refinamento operacional e UX
Reorganização visual de registros e ações, resumo de responsável/realização antes de opções avançadas, ação de registro visível durante rolagem, foco restaurado ao fechar modal, atalhos Alt+N/Alt+F, indicação de filtros ativos, estados vazios com recuperação, validação de intervalo, opção de mostrar senha fictícia, correção do filtro de responsáveis dinâmicos. CPF fictício rejeita texto inesperado. Duplicidade provável por pet ID, tipo, responsável e data (não cancelado) exige confirmação explícita e registra motivo; não é idempotência transacional. CSS sem dependências; responsividade adicional a 320px. CI pendente. Próximo: revisão de lacunas, pacote de homologação demonstrativa e preparação para integração futura; banco segue adiado. Não foram medidos tempos de uso nem feitos testes com usuários.

Validação 6B — run 48476756730: unitários, build e auditoria passaram; 27/28 E2E passaram, falha de rolagem horizontal no Chromium a 320px. Corrigidas restrições de largura e quebra de texto no lote seguinte; confirmar CI.

## Lote 6C — revisão de requisitos e homologação demonstrativa
Matriz RF01–RF24 e roteiro manual em docs/homologacao.md. Separados solicitante médico, executor, responsável pelo laudo e ator de lançamento, campos opcionais quando não conhecidos; modelo de cartão imprimível marcado como não distribuível até definição de URL e autenticação segura. Validação de CPF no login alinhada ao lançamento. Correção CSS de 320px. README atualizado com execução reproduzível e limitações. CI a confirmar. Não há banco, implantação, teste físico do cartão ou homologação com usuários. Estados operacionais completos e outras lacunas constam na matriz. Próximo: fechar pendências locais, confirmar CI, disponibilizar demonstração local para teste fictício; integração externa somente após autorização.

Validação 6C — run 48477251343: 47/47 unitários, 30/30 E2E, TypeScript/build aprovados, zero vulnerabilidades detectadas pelo npm. Regressão de largura 320px corrigida na execução.

## Lote 6D — etapas operacionais
Etapa operacional separada da urgência: solicitado, aguardando realização, processamento, revisão, disponível, cancelado. Novos não realizados começam solicitados; realização direta ou após confirmação de espera inicia prazo; processamento/revisão podem alternar mediante motivo, sem recalcular prazo. Publicação direta permitida após realização e conferência do PDF; retirada volta à revisão. Filtro por etapa, detalhes, histórico, portal e ficha atualizados. Estado agregado pending/published/cancelled mantido por compatibilidade dos indicadores. Sem integração remota. CI pendente. Próximo: inspeção visual renderizada, demonstração local e homologação com usuários fictícios.

Revisão 6D: filtros avançados ativos permanecem visíveis ao retornar da prévia administrativa do tutor, evitando ocultar a seleção de etapa/período. CI pendente.

Runs 48523387502 e 48523458117: 50 testes unitários aprovados na primeira execução, compilação bloqueada por fechamento JSX ausente no indicador de etapa; corrigido. Revalidar compilação e E2E.

Validação final 6D — run 48523584231: 50/50 unitários, 32/32 E2E, build aprovado, npm audit sem vulnerabilidades detectadas. Ciclo operacional concluído na demo.

## Lote 6E — demonstração autônoma e evidência visual
Empacotador gera HTML único a partir do build Vite, com JS/CSS incorporados, CSP sem conexões externas, instruções e SHA256. Sem dependências novas; arquivos gerados ignorados no Git. CI testa o HTML via file://, fluxo médico/recepção/tutor/admin, download, ausência de erros de página/requisições HTTP e captura de nove telas por projeto desktop/mobile. Artefatos de download após testes, retenção 30 dias, sem deploy. Correção Mostrar senha nos campos de login/confirmação e reset da visibilidade na ativação. CI pendente; capturas ainda não inspecionadas manualmente. Próximo: abrir pacote, inspecionar capturas e homologar com Marcel/dados fictícios.

Validação final 6E — commit 473626b, run 48525268073: 50/50 unitários, 34/34 E2E, build e npm audit aprovados. HTML autônomo via file:// passou em Chromium desktop e mobile emulado, sem requisições HTTP ou erros de página no cenário; download PDF validado. Artefato demo ID 16395870085, HTML 275759 bytes, SHA256 dbfaf486bd80fff863096092148b1a20213453d2019a9e83dc892084112c14b8 conferido após extração. Capturas ID 16395325544: 18 PNGs inspecionados em painéis de miniaturas (9 por viewport). Observações: recepção mobile tem lista extensa e indicadores redundantes; navegação superior comprimida no mobile; modal de lançamento requer rolagem interna e captura após escolha do exame não mostra todos os campos simultaneamente. Não detectada rolagem horizontal nas verificações automatizadas. Não confundir com auditoria WCAG ou avaliação com usuários; não testado em Safari/Firefox ou dispositivos físicos. Pacote: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395870085 ; capturas: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395325544 ; expiram em 09/01/2027. Próximo: homologação fictícia com Marcel, compactar fila/indicadores e modal se necessário. Sem implantação ou banco remoto.

## Lote 7A — retomada do banco dedicado
Marcel autorizou retomar Supabase; projeto central-exames (organização Homya, ref yowtiubkjsrnihmyblgl, São Paulo) confirmado vazio. DDL versionado em supabase/schema/7a_initial_private_schema.sql antes da aplicação remota. 16 tabelas privadas, FKs compostas, RLS ENABLE/FORCE e ausência de grants/políticas a clientes; nenhuma exposição de API. CPF lookup HMAC de 32 bytes + ciphertext + final e versão de chave (criptografia e validação a implementar no servidor; sem CPF real). Aplicação remota e verificação pendentes nesta revisão. CLI indisponível; usar histórico de migração remoto via MCP e registrar versão gerada. Nenhum dado clínico, segredo, deploy ou recurso adicional.
