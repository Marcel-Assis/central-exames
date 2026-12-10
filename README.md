# Central de Exames Veterinários

Projeto independente para acompanhamento e distribuição de laudos. Médico: mínimo esforço; recepção: controle operacional; tutor: autonomia.

## Estado atual
MVP demonstrativo React/TypeScript com lançamento, catálogo, prazos, recepção, PDFs locais, portal do tutor e administração. Sem backend ou persistência após recarga. **Somente dados fictícios. Não utilizar na operação clínica real.** Supabase adiado por decisão de produto.

## Executar localmente
Requisito Node.js 22.12 ou superior. Na raiz do repositório:

```sh
npm ci
npm run dev
```

Abra o endereço local mostrado pelo Vite. Alterne Médico, Recepção, Tutor e Administração. No portal, use a conta fictícia fornecida e senha de teste iniciada em demo-. Não informe dados reais.

## Verificações
`npm run verificar` executa testes unitários e build. Para E2E, instale Chromium com `npx playwright install chromium`, compile com `npm run build` e execute `npm run test:e2e`. CI também executa `npm run audit`. A versão HTML inicial permanece em prototype/ como referência histórica.

## Documentação viva
[AGENTS](AGENTS.md) · [Execução](docs/execucao.md) · [Requisitos](docs/requisitos.md) · [Homologação](docs/homologacao.md) · [Regras](docs/regras-de-negocio.md) · [UX](docs/ux.md) · [Arquitetura](docs/arquitetura.md) · [Modelo de dados](docs/modelo-dados.md) · [Segurança](docs/seguranca.md) · [Decisões](docs/decisoes.md) · [Roadmap](docs/roadmap.md) · [Testes](docs/testes.md).

Repositório público: nunca publicar dados de tutores, PDFs reais, segredos ou backups. A aplicação real não está implantada.
