# Privacidade operacional — revisão 17B (13/12/2026)

Status: proposta de controles e roteiro de homologação, não parecer jurídico, política aprovada ou certificação. A clínica deve aprovar finalidade, base legal, responsáveis, prazos e fornecedores antes de dados reais.

## Inventário mínimo
| Dados | Finalidade | Local e controles | Retenção / ação |
|---|---|---|---|
| CPF, nome opcional, vínculo tutor/pet | Identificação e acesso | CPF cifrado e índice HMAC no banco privado; acesso por papel | Prazo definido pelo controlador, considerando obrigações aplicáveis |
| Identidade de funcionários e permissões | Autorização e responsabilização | Auth e memberships; MFA equipe | Revogar no desligamento; retenção auditável conforme necessidade |
| Exames, prazos, PDFs e versões | Disponibilização e histórico | Banco privado e bucket privado; autorização por exame | Retirada revoga acesso; não equivale a eliminação física; definir retenção e descarte |
| Auditoria de operações e acessos | Segurança e rastreabilidade | Eventos privados, sem acesso direto pelo navegador | Definir prazo, acesso e revisão, não guardar senhas ou conteúdo de laudos em logs |
| Fila offline | Continuidade de lançamento | IndexedDB AES-GCM por clínica/funcionário; chave somente memória da sessão; identificadores de escopo e tamanho ainda observáveis | Remover após confirmação; não expirar pendência não reconciliada automaticamente |
| Temporários de PDF / recibos | Scanner, upload e recuperação | Diretórios privados, exigir volume cifrado e proteção contra acesso físico; TTL de spool 24h | Limpeza de temporários; órfãos de Storage e crash exigem reconciliação |
| Auth e credenciais | Autenticação | Segredo local protegido, token em memória; CPF provisório apenas broker assistido | Revogar acesso e rotacionar segredos; não registrar senha ou CPF em logs |

O laudo veterinário não é automaticamente dado sensível de saúde humana; o conteúdo pode incluir dados pessoais ou sensíveis de pessoas. Tratar todo laudo como confidencial. Não inferir consentimento como base universal. A clínica deve documentar finalidade, necessidade, base legal adequada, agentes envolvidos, fornecedores, transferências internacionais e contato de privacidade.

## Direitos dos titulares
Estabelecer canal verificado pela clínica para confirmação/acesso, correção, informação sobre compartilhamento, oposição e demais direitos aplicáveis. Verificar identidade sem enviar CPF, credenciais ou laudos por canais inseguros. Registrar recebimento, escopo, decisão, prazo e resposta. Avaliar eliminação/bloqueio/anonimização considerando hipóteses legais de conservação e preservar evidências necessárias. Não executar exclusão automática irreversível sem regra de retenção aprovada, verificação de vínculos, backup e auditoria. Não confundir revogação do portal com eliminação de dados.

## Incidentes
1. Suspender acesso comprometido e preservar evidências em meio restrito; evitar apagar filas ou logs indiscriminadamente.
2. Avisar o responsável pela clínica, registrar quando tomou conhecimento, natureza, dados e pessoas afetadas, medidas e risco; envolver fornecedor quando necessário.
3. O controlador avalia comunicação à ANPD e aos titulares quando houver risco ou dano relevante, em regra dentro de três dias úteis do conhecimento conforme Resolução CD/ANPD 15/2024, ressalvas normativas aplicáveis.
4. Registrar decisão, comunicação, contenção, recuperação e revisão. Não publicar dados pessoais em issues, chats ou documentação pública.

## Condições de produção ainda pendentes
- Nome e contato reais do controlador e canal de atendimento; aviso de privacidade aprovado e acessível antes de coleta.
- Contratos/atribuições controlador-operador, inventário de suboperadores, localização e transferência internacional.
- Tabela de retenção aprovada por categoria, regras clínicas aplicáveis e teste de descarte/restauração.
- Estação assistida privativa; identidade confirmada antes de CPF provisório; revogação no desligamento, política de dispositivos compartilhados, tela bloqueada e fila não abandonada.
- Criptografia de disco, proteção física, TLS e gestão de segredos; validar isolamento, acessos, Auth/Storage/sincronização e restauração com dados fictícios.
- Procedimento de exportação/correção/eliminação e reconciliação de órfãos ainda não implementado integralmente. Pendências locais cifradas podem ficar inacessíveis após desligamento ou perda de chave; administração deve resolver antes de revogar quando possível, sem compartilhar contas.
- Treinamento e exercício de incidente antes da liberação.

Referências oficiais consultadas em 13/12/2026: LGPD, arts. 6, 18, 46 e 48 (https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm); ANPD, comunicação de incidente (https://www.gov.br/anpd/pt-br/anpd/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis).


## Lote 17C — continuidade e recuperação
17B CI 49116323721 aprovado. Consulta real scripts/report-reconciliation.sql: zero versões, objetos, ausências de arquivos e órfãos (ambiente vazio, não demonstra integridade de documentos reais). Criado manifesto de versões já publicadas, inclusive retiradas, e verificador local npm run backup:verify com SHA-256/tamanho em streaming, caminhos UUID estritos, rejeição de symlink, permissões privadas, duplicatas e travessia; não restaura, não baixa nem exclui. Testes sintéticos adicionados, CI pendente. docs/backup-recuperacao.md separa banco, Storage, segredos e filas; RPO 24h/RTO 4h são metas propostas não aprovadas ou medidas. Exportação automatizada, autenticidade/completude do manifesto, consistência snapshot e restauração real ainda pendentes; nenhuma cópia real realizada nem custo contratado. Não usar dados clínicos até ensaio e liberação.
