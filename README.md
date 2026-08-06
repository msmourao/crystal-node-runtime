# CrystalNode Runtime

[![npm version](https://img.shields.io/npm/v/@crystal-node/runtime.svg)](https://www.npmjs.com/package/@crystal-node/runtime)
[![Node.js](https://img.shields.io/badge/node-%3E%3D14-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Sponsor](https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?logo=github)](https://github.com/sponsors/msmourao)

**Runtimes Node.js para relatórios migrados do Crystal Reports.**

Monorepo com pacotes npm sob `@crystal-node/*`. Documentação HTML (GitHub Pages): pasta [`docs/`](./docs/index.html).

**Apoie o projeto:** [GitHub Sponsors](https://github.com/sponsors/msmourao) · [SPONSORS.md](./SPONSORS.md)

---

## Pacotes

| Pacote | Descrição |
|---|---|
| [`@crystal-node/core`](./packages/core) | Helpers Crystal + chrome/suppress PDF |
| [`@crystal-node/controller`](./packages/controller) | `buildReportModel` comercial / dotnetrequest |
| [`@crystal-node/engine-puppeteer`](./packages/engine-puppeteer) | PDF via Puppeteer |
| [`@crystal-node/engine-wkhtmltopdf`](./packages/engine-wkhtmltopdf) | PDF via wkhtmltopdf |
| [`@crystal-node/engine-weasyprint`](./packages/engine-weasyprint) | PDF via WeasyPrint |
| [`@crystal-node/engine-devbox`](./packages/engine-devbox) | PDF via `res.pdf` + crystal-controller |
| [`@crystal-node/routes`](./packages/routes) | Rotas Express a partir de pastas `*Report` |
| [`@crystal-node/runtime`](./packages/runtime) | **Meta-pacote** — reexporta tudo (API 1.0) |

---

## Instalação no projeto consumidor

### Opção A — tudo de uma vez

```bash
npm install @crystal-node/runtime
# + peers do engine escolhido, ex.:
npm install puppeteer vash
```

### Opção B — só o que precisa (recomendado)

```bash
# Puppeteer
npm install @crystal-node/engine-puppeteer @crystal-node/controller puppeteer vash

# Devbox
npm install @crystal-node/engine-devbox

# wkhtmltopdf
npm install @crystal-node/engine-wkhtmltopdf @crystal-node/controller vash

# WeasyPrint
npm install @crystal-node/engine-weasyprint @crystal-node/controller vash pdf-lib

# Só rotas
npm install @crystal-node/routes express
```

Dependências `@crystal-node/*` internas (ex.: `core`) são instaladas automaticamente.
Peers externos (`puppeteer`, `vash`, `express`, `pdf-lib`) você instala conforme o uso.

---

## Exemplo rápido

```js
const { reportControllerDotnetrequest } = require('@crystal-node/controller');
const { crystalFunctionsRuntime } = require('@crystal-node/core');
const reportEngine = require('@crystal-node/engine-puppeteer');

module.exports = async function (req, res) {
  const model = reportControllerDotnetrequest.buildReportModel(
    req,
    __dirname,
    crystalFunctionsRuntime
  );
  await reportEngine.renderReportPdf(model, res, {
    reportDir: __dirname,
    pdf: { marginTop: 28, marginBottom: 14 }
  });
};
```

Compatível via meta-pacote:

```js
const {
  reportControllerDotnetrequest,
  crystalFunctionsRuntime,
  reportEnginePuppeteer
} = require('@crystal-node/runtime');
```

---

## Desenvolvimento (este repo)

```bash
npm install
npm test
npm run pack:dry
```

### Publicar no npm

Com login/2FA ok:

```bash
npm run publish:all
```

Ou veja a página [docs/publicacao.html](./docs/publicacao.html).

### GitHub Pages

Settings → Pages → branch `main` → folder `/docs`.

---

## Mais docs

- Site HTML: [`docs/index.html`](./docs/index.html)
- Engines (markdown): [`docs/engines-pdf.md`](./docs/engines-pdf.md)
- Rotas: [`docs/rotas-report.md`](./docs/rotas-report.md)
- Migração manual: [`docs/migracao-manual.md`](./docs/migracao-manual.md)
