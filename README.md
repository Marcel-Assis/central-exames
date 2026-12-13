# Central de Exames Veterinários

Projeto independente para acompanhamento e distribuição de laudos. Médico: mínimo esforço; recepção: controle operacional; tutor: autonomia.

## Estado atual
MVP React/TypeScript com lançamento, catálogo, prazos, recepção, PDFs, portal do tutor e administração. A demonstração isolada usa dados fictícios em memória; o backend de homologação possui schema e funções privadas no Supabase, filas e fluxos protegidos, ainda sem validação ponta a ponta de Auth/Storage reais nem implantação. **Não utilizar dados clínicos reais.**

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

## Demonstração sem instalação
Depois de um CI aprovado, baixe `central-exames-demonstracao` na seção Artifacts da execução do GitHub Actions (login GitHub, validade de 30 dias). Extraia o ZIP e abra `Central-de-Exames.html` no Chrome/Edge. Para gerar localmente: `npm ci` e `npm run demo:build`. O teste E2E empacota o build existente antes de rodar. Nenhuma publicação ou servidor externo. Capturas reais da execução ficam no artefato `central-exames-capturas`. Apenas dados fictícios; recarregar perde tudo.

## Backend de homologação
Consulte [ambiente de execução](docs/ambiente.md). Ainda sem credenciais provisionadas, sem autenticação real e sem deploy. Não utilize dados clínicos.
