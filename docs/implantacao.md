# Lote 18 — entrega técnica e roteiro de homologação

**Estado: código preparado para homologação local. Não é implantação em produção.** Nenhum servidor foi contratado, nenhuma credencial real foi copiada para chat e nenhum laudo real foi usado. A conexão administrativa MCP não é a credencial de execução do backend.

## Etapa única de preparação do ambiente
Responsável: operador autorizado pela clínica. Escolher uma máquina Linux Debian/Ubuntu protegida, não-root para executar o app, disco cifrado, internet e acesso administrativo para instalação. Não utilizar os PCs da recepção como servidores sem aprovação e permissões adequadas. Não publicar portas nem usar túnel nesta etapa. Os clientes finais usarão navegador; o backend exige Node, PostgreSQL, ClamAV, QPDF e workspace privado, não cabe em hospedagem estática pura.

1. Clonar repo central-exames e fixar revisão aprovada. Instalar Node LTS compatível (>=22.12), Git, node-pg, qpdf, clamav, clamav-freshclam e postgresql-client. Conferir assinaturas do scanner e disponibilidade de disco.
2. Na raiz: npm ci; npm run verificar; npm run runtime:init. Arquivo .env.exames.local deve permanecer 0600 e do usuário de serviço; não sobrescrever se existir. Usar docs/ambiente.md como referência histórica, prevalecendo este roteiro e a decisão 13D (sem código adicional para tutor).
3. No painel Supabase do projeto yowtiubkjsrnihmyblgl, confirmar que é o projeto isolado, cadastro público desabilitado e que só haverá fixtures fictícias. Obter CA, host de conexão e publishable key. Conexão administrativa confiável, psql interativo: `\\password exames_api_login`, depois ALTER ROLE exames_api_login LOGIN; nunca transmitir senha pelo chat ou usar postgres no runtime. Inserir senha forte, host, usuário e CA no arquivo local. A sessão de administração não é o runtime.
4. Provisionar clínica fictícia e funcionários fictícios através de procedimento administrativo controlado, incluindo permissões, catálogo e MFA; não alterar auth.users diretamente. Configurar EXAMES_CLINIC_ID. Não há bootstrap automático nesta entrega. Credenciais do Storage e Auth admin somente quando funções correspondentes forem habilitadas. Preservar chaves independentes e cópias cifradas; não gerar novamente ao recuperar banco.
5. Rodar npm run runtime:config-check, depois npm run runtime:preflight. O primeiro verifica coerência local, o segundo conexão TLS e papéis reais. Ambos devem aprovar. Rodar scripts/security-audit.sql como administrador. Não abrir serviço se houver falha.

## Matriz de aceite — nenhuma etapa real presumida
| Gate | Evidência necessária | Estado inicial |
|---|---|---|
| G1 | CI da revisão final e auditoria SQL | CI 17D/E aprovado; final pendente |
| G2 | configuração, papel restrito e TLS do runtime | pendente |
| G3 | equipe fictícia com MFA, CPF existente/novo, cadastro sem PDF, ativação assistida e revogação | pendente |
| G4 | scanner, PDF original/otimizado, upload, hash, download autorizado/negado, substituição e retirada | pendente |
| G5 | fila offline, queda durante envio, duas estações, ausência de duplicação e reconciliação | pendente |
| G6 | backup do banco e Storage, restauração isolada, recuperação de chaves | pendente |
| G7 | validação clínica de UX, privacidade, retenção, responsáveis, incidente e infraestrutura | pendente |

## Homologação incremental
- Com as flags iniciais desligadas, habilitar EXAMES_LIVE_ENABLED=true apenas após G2. npm run build; npm run runtime:start; navegador em http://127.0.0.1:8787. Testar login de equipe e cadastro fictício, sem PDF.
- Habilitar individualmente os módulos com dependências exigidas. Para PDF, diretórios absolutos distintos 0700, volume cifrado, scanner e credencial Storage; rodar runtime:storage-smoke com EXAMES_STORAGE_SMOKE_SYNTHETIC=true. Auth smoke exige conta fictícia pré-provisionada e opt-in; sync smoke usa UUIDs fictícios e transação. Desligar flags smoke após uso. Esses comandos não substituem fluxo integrado. Ver docs/homologacao.md.
- Rodar ensaio de backup conforme docs/backup-recuperacao.md. Conferir recuperação e nenhum acesso cruzado. Registrar resultados sem CPF, senhas ou arquivos reais em documentação pública.
- Primeira ativação CPF/CPF assistida na clínica e senha pessoal posterior; não liberar acesso remoto somente pelo CPF. Validar operacionalmente com Marcel. MFA da equipe permanece distinto.
- Para duas estações, definir rede de homologação privada e TLS antes de conectar outros dispositivos; não expor backend de loopback. Proxy deve preservar Host e origem e impedir acesso direto à porta de backend. Separar staging/produção antes do uso real.

## Decisão de implantação
Após G1–G7, aprovar host, domínio, HTTPS, isolamento de scanner, capacidade, monitoramento, rate limiting, gestão de chaves, política de retenção, backup automático e procedimento de recuperação. Sem aprovação não habilitar dados reais. Deploy de produção não foi executado. Em incidente, interromper acesso, preservar evidências e fila, revogar credenciais comprometidas de forma controlada; não apagar storage nem restaurar sobre produção.


## Lote 19A — adaptação Cloudflare Workers (núcleo)
18 CI 49120567412 aprovado. Nova decisão: migrar para stack do Homya com recursos separados, sem VPS. Núcleo edge e pool injetável reutilizam gateway/Auth/CPF, SET LOCAL, verificação de papel por transação, proteção de origem, clinic_id, headers, rate binding e feature flags; PDF, tutor e sync bloqueados no edge até adaptação. Testes mockados incluídos, CI pendente. Registry npm inacessível no ambiente local (EAI_AGAIN), sem driver/bundle/configuração CF definitiva, nenhum deploy ou recurso criado. Hyperdrive deverá ter cache desligado; confirmar TLS e permissões reais. Docs/cloudflare-migracao.md registra dependências e próximos passos. Sem mudanças no banco ou Homya, sem custo.
