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
