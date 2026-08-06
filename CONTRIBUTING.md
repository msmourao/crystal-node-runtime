# Contribuindo

## Setup

```bash
npm install
npm test
```

O repositório usa **npm workspaces**. O código publicável está em `packages/*`.

## Estrutura

- `packages/core` — helpers Crystal + pdf-chrome-suppress
- `packages/controller` — builders de model
- `packages/engine-*` — engines PDF
- `packages/routes` — rotas Express
- `packages/runtime` — meta-pacote (reexports)
- `docs/*.html` — site GitHub Pages
- `test/` — testes do monorepo

## Antes do PR

1. `npm test` verde
2. `npm run pack:dry` ok
3. Atualizar CHANGELOG se a API mudar

Não há dependências de produção obrigatórias nos peers pesados (`puppeteer`, etc.) — ficam na app hospedeira.
