# Plano de testes
Unitários iniciais: normalização de nomes, CPF válido/inválido/repetido, busca combinada, prazo dias úteis e corridos, atraso e publicação.
Integração futura: cadastro simultâneo do mesmo CPF; pets homônimos; CPF formatado; busca sem nome; registro múltiplo e idempotente; prazo a partir de coleta; publicação sem PDF rejeitada; upload falho preserva pendência; remover reabre sem mudar prazo; versão antiga negada; recepção não altera autoria; conflito de edição; reconexão; visualização administrativa não marca leitura; tutor A não acessa B nem por URL direta; sessão revogada; arquivo inválido; tentativa de enumeração; recuperação; acesso mobile e teclado; backup/restauração.
Critérios: testes de regras, API, políticas RLS/Storage, fluxo E2E e acessibilidade antes de produção. Ver docs/execucao.md para verificações efetivamente executadas.

Lote 1B: testes adicionados para criação múltipla, novo tutor, vínculo cruzado, CPFs de demonstração, busca, exame não realizado e transições de laudo. Comando: `npm run verificar` (Node + TypeScript + Vite). Verificar resultado de CI antes de declarar aprovado.
