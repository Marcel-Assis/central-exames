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
