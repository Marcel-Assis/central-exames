# Central de Exames Veterinários

Projeto independente para acompanhamento e distribuição de laudos. Médico: mínimo esforço; recepção: controle operacional; tutor: autonomia.

## Estado
Lote 0 consolidado. Lote 1A: protótipo navegável, sem autenticação real, sem banco e sem armazenamento de documentos. Não utilizar dados reais. Abra com servidor HTTP local: `python3 -m http.server 8080` e visite `http://localhost:8080/prototype/`. Node 20+ para `node --test tests/*.test.mjs`.

## Documentação viva
Leia [AGENTS](AGENTS.md), [execução](docs/execucao.md), [requisitos](docs/requisitos.md), [regras](docs/regras-de-negocio.md), [UX](docs/ux.md), [arquitetura](docs/arquitetura.md), [segurança](docs/seguranca.md), [decisões](docs/decisoes.md), [roadmap](docs/roadmap.md) e [testes](docs/testes.md).

Repositório público: nunca publicar dados de tutores, PDFs, segredos ou backups. A aplicação real não está implantada.
