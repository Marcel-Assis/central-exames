# Requisitos funcionais

| ID | Requisito MVP |
|---|---|
| RF01 | Portal único do tutor com login CPF normalizado |
| RF02 | Cadastro progressivo automático pelo primeiro exame, sem telefone ou e-mail obrigatório |
| RF03 | Nome do tutor opcional, complementável; pet obrigatório |
| RF04 | Um tutor por CPF; IDs internos e múltiplos pets, inclusive homônimos |
| RF05 | Busca parcial sem acentos por tutor e pet, combinável, CPF ou protocolo |
| RF06 | Ficha unificada e histórico por pet |
| RF07 | Lançamento rápido por médico e recepção, múltiplos exames individuais |
| RF08 | Catálogo, favoritos, profissionais e prazos padrão configuráveis |
| RF09 | Prazo a partir da realização/coleta conforme regra, dias úteis/corridos |
| RF10 | Painel médico com atrasados, vencem hoje, pendentes e publicados |
| RF11 | Painel recepção global, filtros por responsável, laboratório, status e período |
| RF12 | Separar solicitante, executor, responsável pelo laudo e ator administrativo |
| RF13 | Anexar PDF privado como rascunho, conferir identificação e publicar |
| RF14 | Remover imediatamente laudo incorreto e reabrir pendência |
| RF15 | Substituir laudo por versão nova e preservar auditoria restrita |
| RF16 | Recepção publica somente documento finalizado/autorizado |
| RF17 | Tutor vê status, previsão, histórico e documentos vigentes |
| RF18 | Visualizar, baixar PDF original com nome padronizado e compartilhar nativamente |
| RF19 | Visualizar como tutor sem assumir identidade nem marcar leitura do tutor |
| RF20 | Permissões por perfil, funcionários com contas individuais |
| RF21 | Sincronização autorizada, atualização após reconexão e prevenção de conflitos |
| RF22 | Auditoria de criação, alteração, publicação, remoção e acesso |
| RF23 | Cartão impresso genérico com site e instruções, sem QR ou senha individual |
| RF24 | Primeiro acesso CPF + CPF, com troca obrigatória para senha pessoal; prova independente de identidade e recuperação segura exigidas antes de produção; atualmente apenas demonstração fictícia |

Fora do MVP: edição clínica de laudos, IA, WhatsApp API, importação automática de e-mail, portal laboratório/motoboy, ZIP e links públicos temporários. Nenhuma integração com cadastro atual é obrigatória.

## Lote 11A — decisão de primeiro acesso e ações do portal
Marcel reafirmou explicitamente CPF como login e senha provisória no primeiro acesso (CPF+CPF), com troca obrigatória para senha pessoal. Sem QR, SMS, telefone ou e-mail obrigatório para tutor. CPF é identificador público previsível, não prova de identidade; antes de abrir acesso real deve haver confirmação de identidade independente pela recepção, proposta técnica ainda a validar no fluxo de ativação/recuperação (credencial de uso único entregue presencialmente, sem QR, ou outro mecanismo seguro equivalente). Não foi liberado CPF+CPF em produção; demo continua com CPF+CPF, portal conectado de homologação ainda usa conta Auth previamente verificada. Módulo server/owner-first-access.mjs prepara normalização/comparação do CPF provisório, regra de senha pessoal e geração de prova aleatória com HMAC por clínica/tutor/finalidade, validade proposta de 24h. Não há persistência, consumo transacional, limitação de tentativas, provisioning Auth ou endpoint de ativação; não se trata de autenticação funcional. Nenhum CPF é armazenado como senha em texto puro. Novo portal: abrir PDF em aba do navegador mediante blob privado, baixar, compartilhar arquivo com Web Share quando suportado ou baixar para anexar manualmente. Revoga URL local ao fechar; logs do banco são tentativas autorizadas, não confirmação de leitura/envio; arquivo baixado não revogável. Sem link público. Botão Atualizar. 10C CI 49088170425: 72 unitários + 44 E2E aprovados, zero vulnerabilidades npm; avisos DEP0169 do ambiente CI. Testes 11A pendentes. Nenhuma alteração de banco, credencial ou recurso contratado.

## Lote 11C — criação automática vinculada ao lançamento (decisão de Marcel)
Ao informar CPF o médico consulta o tutor; somente ao salvar os dados do primeiro exame cria cadastro e solicita criação da conta, sem anexar PDF. CPF existente reutiliza tutor/conta e senha, adiciona exames ao paciente escolhido, não duplica, não redefine senha, não reativa conta revogada. Registro do exame e intenção de provisionamento na mesma transação (owner_provision_jobs, chave clínica+tutor); conta Auth é operação externa, não parte da transação. Se habilitada homologação, API tenta imediatamente criar conta Auth pendente após commit, com alias interno aleatório por job, sem CPF ou endereço real, senha de bootstrap aleatória desconhecida, metadados administrativos vinculados ao job; reconcilia por alias e app_metadata (não por user_metadata), bloqueia concorrência com lease de 2 min, não adota conta conflitante. A senha provisória CPF+CPF permanece requisito do futuro broker, não foi gravada no Auth nem habilitada para dados reais. Falha Auth não invalida o exame; job persiste e pode ser retomado em novo registro/repetição idempotente; worker autônomo de retries e reconciliação operacional pendente. Flag EXAMES_OWNER_AUTO_PROVISION_HOMOLOGATION e credencial SUPABASE_AUTH_ADMIN_JWT somente ambiente seguro; desligada por padrão. Alias .invalid e API Admin precisam de teste real antes de ativação. Sem nova etapa de médico, sem PDF, sem telefone/email obrigatório, sem dependência de recepção para criar conta. Confirmação de identidade e troca de senha separadas e pendentes. 11B CI 49090469141 final 77 unitários + 46 E2E aprovados. SQL e CI 11C pendentes. Nenhum dado real, credencial, deploy ou custo.

## Lote 13D — decisão de Marcel: nenhum código adicional
Esta decisão substitui a proposta de código dos lotes 11B e 13C. Tutor usa somente CPF e senha provisória CPF, troca obrigatória por senha pessoal; sem código, QR, e-mail, telefone ou SMS. Para evitar tomada de conta por qualquer pessoa que conheça o CPF, primeiro acesso e recuperação de dados reais ficam previstos em modo assistido na clínica: funcionário autenticado AAL2 com manage confirma presencialmente identidade, tutor digita CPF/CPF e define senha pessoal na estação assistida. É uma decisão técnica de segurança a homologar, não autoativação remota por CPF sozinho. Conta continua criada automaticamente no lançamento, sem PDF. Login posterior remoto CPF+senha pessoal. Código e rota pública de ativação removidos da interface/runtime, grants de emissão/claim antigos revogados, operação assistida registra ator real, estado inconclusivo, recuperação revoga acesso anterior e finalização bloqueia sessão anterior. Marcador aleatório interno não é código de usuário, nunca sai do backend. Flag EXAMES_OWNER_ACTIVATION_HOMOLOGATION juntamente com flags CPF e tutor, sem exigir EXAMES_OWNER_PROOF_HOMOLOGATION. A coluna digest legada é reaproveitada como marcador interno; migrações/testes históricos de códigos documentam fases anteriores e não devem rodar contra a revisão atual sem adaptação. 13C CI 49093389632: 98 unitários, 56 E2E aprovados. Auth real e revisão operacional ainda pendentes, homologação desligada. Nenhum dado real/deploy/custo.
