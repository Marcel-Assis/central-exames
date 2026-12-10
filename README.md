# Central de Exames Veterinários

Projeto independente para acompanhamento e distribuição de laudos. Médico: mínimo esforço; recepção: controle operacional; tutor: autonomia.

## Estado
Lote 1B: interface React/TypeScript de demonstração, sem autenticação real ou backend. Node 22.12+: `npm install`, `npm run dev`, `npm run verificar`. A versão HTML antiga permanece em `prototype/`. Dados fictícios em memória, não utilizar dados reais.

## Documentação viva
Leia [AGENTS](AGENTS.md), [execução](docs/execucao.md), [requisitos](docs/requisitos.md), [regras](docs/regras-de-negocio.md), [UX](docs/ux.md), [arquitetura](docs/arquitetura.md), [segurança](docs/seguranca.md), [decisões](docs/decisoes.md), [roadmap](docs/roadmap.md) e [testes](docs/testes.md).

Repositório público: nunca publicar dados de tutores, PDFs, segredos ou backups. A aplicação real não está implantada.

Lote 3A: ficha de tutor e pacientes, detalhes operacionais de exames, filtros de período e adaptador em memória. Banco remoto adiado por decisão de produto. Não há persistência após recarga.
