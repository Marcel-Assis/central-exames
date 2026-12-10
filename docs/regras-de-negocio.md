# Regras de negócio
- CPF normalizado e dígitos verificadores válidos; validação não comprova identidade. Não duplicar por concorrência: unicidade no banco e transação idempotente. Não identificar pet só pelo nome.
- Cadastro sem nome permanece pesquisável por CPF, pet ou protocolo; a busca nominal só funciona após preencher o nome. Campos de busca combinados por AND no mesmo vínculo.
- Cada exame tem ID, tipo, pet, responsáveis, protocolo, datas, prazo e status. Estados: solicitado, aguardando realização, em processamento, aguardando revisão, disponível, cancelado. Atraso é condição derivada do prazo, não estado independente. Prazo ausente antes da realização quando aplicável.
- Prazo automático por catálogo/profissional/laboratório; alteração motivada e auditada. Não recalcular prazos históricos ao alterar configuração. Fuso America/Sao_Paulo; calendário de feriados da clínica pendente.
- Upload não é publicação. Falha de upload não muda status. Confirmar paciente e versão; só marcar disponível após confirmação do servidor.
- Remoção lógica retira acesso imediatamente, invalida links e reabre pendência sem mudar prazo original; cópias já baixadas não podem ser revogadas. Em documento errado remover antes de substituir. Substituição atômica publica versão nova; histórico restrito segundo retenção definida.
- Recepção atua com sua própria identidade; atribuição médica não equivale a autoria clínica. Não editar nem assinar laudo médico.
- Visualização administrativa não altera leitura pelo tutor; acesso e download são eventos distintos. Identificar possível incidente de privacidade ao vincular laudo errado.
- Alterações concorrentes usam versão/controle otimista; erro explicita conflito e recarrega registro. Realtime é sinal de atualização, não fonte de autorização.

- No protótipo 6C, solicitante (médico), executor (profissional ou laboratório), responsável pelo laudo e ator de registro são distintos. Ausência de informação é explícita; não inferir autoria clínica. Atribuição do responsável não modifica os demais campos. Edição posterior dos papéis e IDs estáveis ficam pendentes.

- 6D: etapa operacional e urgência são dimensões distintas. Solicitação pode ir para espera ou diretamente para realização; realização inicia processamento e prazo. Processamento/revisão alternam com motivo, sem mudar prazo. Publicação pode ocorrer diretamente após realização e conferência, sem clique obrigatório de revisão; retirada retorna revisão. Cancelado não pode avançar. Tutor vê etapa pública, não motivo interno.
