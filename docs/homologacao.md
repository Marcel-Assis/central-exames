# Homologação do MVP demonstrativo — Lote 6C
Revisão do código e dos requisitos; não é homologação clínica, de produção ou certificação de segurança. Dados fictícios exclusivamente.

| Requisito | Estado na demonstração | Pendência para uso real |
|---|---|---|
| RF01 | Login CPF demo | Autenticação real e URL única |
| RF02 | Cadastro progressivo | Transação e unicidade no servidor |
| RF03 | Nome opcional, pet obrigatório | Validação e persistência |
| RF04 | IDs, CPF único em memória, homônimos | Restrições e concorrência |
| RF05 | Busca cruzada, CPF/protocolo | Índices e autorização |
| RF06 | Ficha e histórico por pet | Persistência e correções de vínculos |
| RF07 | Registro múltiplo e repetição explícita | Idempotência e métricas com usuários |
| RF08 | Catálogo, favoritos e responsáveis | IDs estáveis, persistência, autorização |
| RF09 | Prazos e feriados manuais | Validar calendário da clínica |
| RF10 | Painel médico | Piloto de usabilidade |
| RF11 | Painel recepção, filtro por responsável/lab | Escala real e filtros persistentes por usuário |
| RF12 | Solicitante, executor, responsável e ator distintos no registro; detalhes exibem os campos | FKs reais e edição auditada de papéis; não inferir autor clínico |
| RF13 | PDF local, prévia, confirmação | Storage privado, staging durável, validação servidor |
| RF14 | Retirada local | Revogação de autorização e tratamento de incidente |
| RF15 | Metadados das versões | Retenção segura de versões anteriores e transação |
| RF16 | Confirmação explícita de documento autorizado | Permissões servidor e processo clínico |
| RF17 | Portal por pet e situação | Autenticação e sincronização |
| RF18 | Download original; compartilhar condicional | Dispositivos reais e validação de PDF |
| RF19 | Prévia administrativa separada | Autorização e auditoria servidor |
| RF20 | Funcionários e permissões demo | Login individual, MFA, RLS/servidor |
| RF21 | Estado compartilhado entre perfis da mesma página | Pendente: sincronização entre dispositivos, reconexão, conflitos |
| RF22 | Eventos locais de operações e acessos | Auditoria durável, ator autenticado e retenção |
| RF23 | Modelo genérico imprimível, sem QR ou senha individual | URL definitiva, instrução segura de primeiro acesso, impressão física |
| RF24 | CPF provisório e troca fictícia | Bloqueio de produção: identidade e recuperação seguras |

## Roteiro de teste manual (somente fictício)
1. Node 22.12+: npm ci, npm run dev; abrir localhost exibido no terminal.
2. Médico: CPF fictício, escolher pet, dois exames, conferir prazo, repetir intencionalmente.
3. Recepção: busca cruzada, conferir solicitante/executor/responsável/ator; confirmar realização e ajustar prazo; publicar PDF fictício.
4. Tutor: primeiro acesso, trocar senha, consultar/baixar laudo, sair e reentrar; conferir versão atualizada após substituição/retirada no perfil de recepção.
5. Administração: criar responsável, alterar permissão de funcionário, personalizar textos; abrir cartão de acesso e testar impressão apenas como modelo.
6. Reiniciar página: esperar perda dos dados (repositório em memória).
7. Anotar falhas, tempo de cada tarefa e cliques; sem alegar ganhos antes de medir.

## Lacunas transversais
6D: etapas solicitado, aguardando realização, processamento e revisão adicionadas ao estado agregado; publicação e cancelamento encerram a pendência. Urgência permanece independente. A implementação local foi validada no run 48523584231; sincronização e regras transacionais do servidor continuam pendentes. Não há recuperação segura, RLS, upload remoto, sincronização, backups, gestão de incidentes, auditoria inviolável, autenticação real, isolamento de ambientes implantados ou avaliação LGPD pela clínica. Acessibilidade e teste em celulares reais continuam pendentes. Não implantar ou usar com dados reais. Nenhum endereço definitivo definido.

## Pacote demonstrativo 6E
Após execução verde do CI, baixar o artefato central-exames-demonstracao, extrair e abrir Central-de-Exames.html no Chrome/Edge. Não requer servidor ou Node. Recarregar descarta tudo. Artefato central-exames-capturas contém evidência renderizada automatizada dos perfis, não validação visual humana. Não distribuir ao público ou usar dados reais. Testes físicos e avaliação com usuários permanecem pendentes.

Validação final 6E — commit 473626b, run 48525268073: 50/50 unitários, 34/34 E2E, build e npm audit aprovados. HTML autônomo via file:// passou em Chromium desktop e mobile emulado, sem requisições HTTP ou erros de página no cenário; download PDF validado. Artefato demo ID 16395870085, HTML 275759 bytes, SHA256 dbfaf486bd80fff863096092148b1a20213453d2019a9e83dc892084112c14b8 conferido após extração. Capturas ID 16395325544: 18 PNGs inspecionados em painéis de miniaturas (9 por viewport). Observações: recepção mobile tem lista extensa e indicadores redundantes; navegação superior comprimida no mobile; modal de lançamento requer rolagem interna e captura após escolha do exame não mostra todos os campos simultaneamente. Não detectada rolagem horizontal nas verificações automatizadas. Não confundir com auditoria WCAG ou avaliação com usuários; não testado em Safari/Firefox ou dispositivos físicos. Pacote: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395870085 ; capturas: https://github.com/Marcel-Assis/central-exames/actions/runs/48525268073/artifacts/16395325544 ; expiram em 09/01/2027. Próximo: homologação fictícia com Marcel, compactar fila/indicadores e modal se necessário. Sem implantação ou banco remoto.

## Lote 9C — operações conectadas de recepção/médico
Detalhes com datas, prazo original/atual, responsável e etapa. Operações autorizadas pela API existente: realizar, alternar etapa, reagendar prazo, atribuir responsável, cancelar e retirar laudo. Versão otimista, motivo, confirmação explícita em cancelamento/retirada; conflito bloqueia nova tentativa até atualizar fila. Indicadores da página distinguem etapa de urgência e usam fuso da clínica; não representam totais globais. Consulta automática somente primeira página visível, sem modal ou requisição em andamento. Download não inicia após desmontagem do workspace. E2E com API simulada para revisão, conflito e retirada. Nenhuma alteração remota/credenciais/dados reais. CI pendente; 9B unitários/build aprovados, E2E ainda em execução na última consulta. Próximos: filtros globais, gestão de cadastro, administração, portal de tutor e homologação real após provisionamento. Polling ainda não equivale a Realtime.


## Lote 16A — pré-homologação da infraestrutura remota
15D CI 49098963506 aprovado. Consulta SQL de metadados do projeto real: 20 migrações, 18/18 tabelas privadas com RLS forçada, zero grants diretos nas tabelas para anon/authenticated/api_login/gateway/owner_login, papéis sem privilégios administrativos; api_login pode SET para os dois papéis restritos sem herdar privilégios, permanece NOLOGIN. Bucket central-exames-laudos privado, MIME PDF, sem teto específico de bucket; limites globais do provedor continuam. Trigger de auditoria ativo. Zero clínicas, usuários Auth, exames, laudos e objetos no bucket. Check de inicialização ampliado para todos os objetos tabulares privados, atributos de papéis, isolamento dos dois papéis, presença das funções recentes e ausência de acesso cruzado. Comando npm run runtime:preflight verifica conexão TLS e papéis sem iniciar servidor ou imprimir segredos; não testa Auth/Storage, não provisiona credenciais. Testes mockados de falha de startup incluídos, CI pendente. Bloqueio real: login dedicado NOLOGIN, credenciais seguras e fixtures Auth/clinica ainda não provisionadas, sem ambiente confiável para executar runtime. Não liberar produção. Próximos: provisionamento local seguro, Auth e MFA fictícios, upload/download/retirada real, offline e sincronização entre estações. Sem custo ou alteração de banco neste lote.


## Lote 16B — preparação e teste de autenticação
16A CI 49101427563 aprovado. Teste SQL real 3/3: gateway_context, gateway_owner_assisted_reconcile e gateway_report_reconcile negam chamadas sem sessão. Corrigida expressão regular do alias interno de confirmação de senha (escape duplicado rejeitava alias válido); teste agora cobre o adaptador Auth diretamente, identidade divergente, recusa, alias inválido e logout local da sessão de prova. Falha de logout não confirma operação; session_floor continua defesa adicional na finalização. Novo npm run runtime:auth-smoke, opt-in local EXAMES_AUTH_SMOKE_SYNTHETIC=true, exige conta exclusivamente fictícia pré-provisionada, UUID, alias interno e senha em EXAMES_AUTH_SMOKE_USER_ID/ALIAS/PASSWORD no arquivo privado, além da publishable key. Não cria conta, não redefine senha, não imprime tokens/segredos; verifica senha, identidade e logout do provedor, não valida MFA nem autorização clínica. Não foi executado contra Auth real: faltam fixture, ambiente protegido e provisionamento; não contornar com escrita direta em auth.users, serviço público ou exposição de segredo. CI deste lote pendente. Sem migração, custo ou deploy.


## Lote 16C — pré-homologação do Storage
16B CI 49109123778 aprovado. Consulta remota confirmou policy de storage.objects que exclui central-exames-laudos de acesso direto anon/authenticated, e gateway_report_read retorna hash e bytes do laudo publicado mediante sessão/autorização. Adaptador rejeita chaves fora do formato UUID/UUID/UUID.pdf, respostas parciais ou codificadas e parâmetros de verificação inválidos. Testes mockados cobrem rejeições e divergência de tamanho. Novo npm run runtime:storage-smoke, opt-in EXAMES_STORAGE_SMOKE_SYNTHETIC=true, exige credencial Storage local, publishable key e workspace privado. Gera PDF sem validade clínica com chave aleatória, testa criação exclusiva, hash/tamanho remoto e negativa de leitura sem sessão, tenta remover apenas o objeto criado e confirma resposta de remoção; se upload/limpeza inconclusivos informa exclusivamente chave fictícia para conferência. Não usa SQL para excluir objetos, não aceita caminho de laudo de usuário, não publica exame, não testa autorização tutor, substituição/retirada ou exclusão física/versionamento. Não executado no Storage real por falta de ambiente e segredo; CI pendente. Política atual permissiva para outros buckets se existirem; revisar escopo em auditoria. Sem migração, custo contratado, dependência ou deploy.


## Lote 16D — contingência e pré-homologação da sincronização
16C CI 49111229727 aprovado. Consulta de metadados real confirmou trigger AFTER INSERT ativo em audit_events e pg_notify apenas com clinic_id. Listener passa a executar SELECT 1 a cada 15s, com watchdog de 5s; perda silenciosa degrada estado, libera espera e reconecta após 3s, sem bloquear operações clínicas; callbacks antigos descartados. Navegador cancela espera quando offline/oculto, retoma ao voltar, preserva modal/filtros e usa intervalo maior no modo degradado. Teste mockado de timeout silencioso, reconexão e isolamento da conexão anterior. Novo npm run runtime:sync-smoke, opt-in EXAMES_SYNC_SMOKE_SYNTHETIC=true, duas conexões TLS com papel restrito, UUIDs aleatórios sem registros clínicos, verifica entrega após commit, ausência após rollback e filtro de outra clínica; não executado no remoto por ausência de credenciais/runtime. Não valida operação clínica real ou estações físicas. CI pendente. Sem migração, custo ou deploy. Mantida necessidade de homologação Auth, Storage, sincronização e fluxo completo antes de produção.


## Lote consolidado 17D–17E — desempenho e revisão funcional
17C CI 49118073659 aprovado. Consultas de fila cancelam requisições obsoletas ao trocar filtros/página ou sair, timeout de 30s apenas para listagens, recuo de página quando última página deixa de existir. Portal tutor atualiza a cada 30s em primeiro plano e ao reconectar/voltar à aba, não durante visualização de laudo; cancela consultas substituídas, limpa resultados em falha e encerra sessão em 401/403. Bridge conta somente Auth admitido no limitador específico; mantém limites globais e sem limite artificial de tamanho PDF. Testes de transporte com aborto, concorrência de consulta/sync/upload, e cenário E2E de tutor aguardando/publicado e revogação. CI deste lote pendente. Sem medição de latência real, teste de carga real ou validação visual nas estações físicas. Próximo lote 18: preparação de implantação e homologação protegida; produção bloqueada até Auth/Storage/sync/backup reais, controles operacionais e decisão de infraestrutura. Não houve migração, custo, dependência ou deploy.


## Lote 18 — preparação de implantação e entrega técnica
17D–17E CI 49118389511 aprovado. Criado validador de configuração de homologação e arquivo privado 0600/owner sem symlink, dependências de flags, chaves independentes, projeto correto e bloqueio do fluxo legado de códigos; aplicado no startup e comando runtime:config-check sem chamadas remotas. init-runtime inclui campos opt-in smoke desligados. Testes unitários e roteiro docs/implantacao.md com gates G1–G7. CI final pendente. Roadmap de implementação planejado encerrado, NÃO produção: ainda falta máquina Linux protegida, credenciais TLS e papel dedicado LOGIN, clínica/contas sintéticas, Auth/MFA/Storage/sync reais, ensaio de backup, decisões LGPD/infra e validação clínica. Não houve deploy, mudança no banco, dados reais ou custo. Não iniciar novos lotes apenas para adiar homologação; próximo passo é provisionamento seguro e execução dos gates.
