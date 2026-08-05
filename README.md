# @crystal-node/runtime

[![npm version](https://img.shields.io/npm/v/@crystal-node/runtime.svg)](https://www.npmjs.com/package/@crystal-node/runtime)
[![Node.js](https://img.shields.io/badge/node-%3E%3D14-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Sponsor](https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?logo=github)](https://github.com/sponsors/msmourao)

**Runtimes Node.js para relatórios migrados do Crystal Reports.**

Transforme pastas `*Report` (HTML Vash + controller) em PDFs fiéis — com controllers prontos, helpers no estilo Crystal, quatro engines de PDF e montagem automática de rotas Express.

> Pacote de **runtime / publicação**. Não inclui o gerador `.rpt` nem o CrystalNode Studio.

**Apoie o projeto:** [GitHub Sponsors](https://github.com/sponsors/msmourao) · [SPONSORS.md](./SPONSORS.md)

---

## Por que usar

| Vantagem | Detalhe |
|---|---|
| **Sem Crystal no servidor** | O `.rpt` já foi migrado; em produção só roda Node + HTML/Vash + PDF |
| **API única entre engines** | `renderReportPdf(model, res, options)` — troque Puppeteer ↔ wkhtmltopdf ↔ WeasyPrint ↔ Devbox só no `require` |
| **Helpers Crystal no template** | `toText`, `rows`, `getField`, chrome de página, etc. nos `.html` Vash |
| **Payload legado e comercial** | Controllers para body estilo .NET (`dotnetrequest`) ou payload comercial |
| **Rotas por convenção** | Pastas `*Report` viram rotas HTTP automaticamente |
| **Leve no npm** | Peers opcionais: você instala só o que o engine escolhido precisa |
| **Header/footer + suppress** | Página condicional (`data-cr-suppress-if`) alinhada ao comportamento Crystal |

```mermaid
flowchart LR
  A[POST /relatorio] --> B[controller.js]
  B --> C[buildReportModel]
  C --> D[Vash HTML]
  D --> E[Engine PDF]
  E --> F[application/pdf]
```

---

## Índice

- [Instalação](#instalação)
- [Dependências](#dependências)
- [Escolher o engine](#escolher-o-engine)
- [Estrutura de um relatório](#estrutura-de-um-relatório)
- [Exemplo completo](#exemplo-completo)
- [Rotas automáticas](#rotas-automáticas)
- [API do pacote](#api-do-pacote)
- [Opções de PDF](#opções-de-pdf)
- [Documentação](#documentação)
- [Scripts](#scripts)
- [Patrocínio](#patrocínio)
- [Licença](#licença)

---

## Instalação

```bash
npm install @crystal-node/runtime
```

Instale **também** as dependências do engine que for usar (tabela abaixo). Elas não vêm embutidas de propósito: cada app escolhe um stack.

Via Git (antes do publish no npm, ou para pinagem):

```bash
npm install git+https://github.com/msmourao/crystal-node-runtime.git
```

**Requisitos mínimos:** Node.js **≥ 14**, npm 6+.

---

## Dependências

Nada é obrigatório no `package.json` da sua app além do próprio runtime — o resto são **peers opcionais** ou binários do sistema.

### Matriz rápida

| Você quer… | Instalar no projeto | Extra no sistema |
|---|---|---|
| Só o runtime (Devbox com `res.pdf`) | `@crystal-node/runtime` | — |
| PDF com Chromium | `+ puppeteer` `+ vash` | libs do SO para Chromium em Docker/CI |
| PDF com wkhtmltopdf | `+ vash` | binário [wkhtmltopdf](https://wkhtmltopdf.org/downloads.html) no `PATH` |
| PDF com WeasyPrint | `+ vash` | Python 3 + [WeasyPrint](https://doc.courtbouillon.org/weasyprint/) |
| Rotas Express automáticas | `+ express` | — |
| Suppress de header/footer por página (Puppeteer / WeasyPrint) | `+ pdf-lib` | — |

### Peers npm (declarados no pacote)

| Pacote | Quando | Links |
|---|---|---|
| [`express`](https://www.npmjs.com/package/express) `>=4` | `mountReportRoutes` / `createReportRouter` | peer opcional |
| [`vash`](https://www.npmjs.com/package/vash) `>=0.12.4` | Puppeteer, wkhtmltopdf, WeasyPrint (templates) | peer opcional |
| [`puppeteer`](https://www.npmjs.com/package/puppeteer) `>=19` | engine Puppeteer | peer opcional |
| [`pdf-lib`](https://www.npmjs.com/package/pdf-lib) `>=1.17` | merge/suppress de chrome por página | peer opcional |

### Comandos prontos

```bash
# Devbox (framework com res.pdf)
npm install @crystal-node/runtime

# Puppeteer (recomendado para apps Node genéricas)
npm install @crystal-node/runtime puppeteer vash
# + pdf-lib se o relatório usa suppress condicional por página
npm install pdf-lib

# wkhtmltopdf
npm install @crystal-node/runtime vash
# depois: instalar o binário wkhtmltopdf no SO

# WeasyPrint
npm install @crystal-node/runtime vash pdf-lib
# depois: pip install weasyprint  (e Pango no Windows, se necessário)

# Rotas automáticas
npm install express
```

Guia detalhado por engine, debug e header/footer: **[docs/engines-pdf.md](./docs/engines-pdf.md)**.

---

## Escolher o engine

| Engine | Melhor quando… | Prós | Atenções |
|---|---|---|---|
| **Devbox** | App já usa `res.pdf` | Zero Chromium/binário extra; encaixa no stack Devbox | Precisa do adapter do framework |
| **Puppeteer** | App Node “comum” / Docker | Instalação via npm; Chromium embutido; boa fidelidade CSS | Imagem Docker maior; sandbox em CI |
| **wkhtmltopdf** | Infra já tem o binário | Rápido, estável em muitos ambientes legados | Binário separado; CSS mais limitado que Chromium |
| **WeasyPrint** | Tipografia / CSS print | Bom motor de print CSS; `@page` nativo | Python + libs; maturidade de chrome ainda em evolução |

A troca no código é só o módulo:

```js
const reportEngine = require('@crystal-node/runtime/report-engine-puppeteer');
// const reportEngine = require('@crystal-node/runtime/report-engine-devbox');
// const reportEngine = require('@crystal-node/runtime/report-engine-wkhtmltopdf');
// const reportEngine = require('@crystal-node/runtime/report-engine-weasyprint');

await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: { /* … */ } });
```

---

## Estrutura de um relatório

Convenção: pasta cujo nome termina com **`Report`**, com `controller.js` + templates Vash.

```text
src/core/
└── lotes/dicon/termo/cienciaReport/
    ├── controller.js          # handler HTTP
    ├── report.html            # corpo
    ├── report_header.html     # opcional
    ├── report_footer.html     # opcional
    ├── crystal-pdf.json       # opcional (margens / página)
    └── images/                # opcional
```

Com `mountReportRoutes`, a pasta acima vira:

```text
POST /lotes/dicon/termo/ciencia
```

(o sufixo `Report` é removido do último segmento.)

---

## Exemplo completo

### 1. Controller (Puppeteer + payload .NET)

Salve como `…/cienciaReport/controller.js`:

```js
'use strict';

const {
  reportControllerDotnetrequest,
  crystalFunctionsRuntime,
  reportEnginePuppeteer
} = require('@crystal-node/runtime');

module.exports = async function (req, res) {
  const reportDir = __dirname;

  const model = reportControllerDotnetrequest.buildReportModel(
    req,
    reportDir,
    crystalFunctionsRuntime
  );

  await reportEnginePuppeteer.renderReportPdf(model, res, {
    reportDir,
    pdf: {
      marginTop: 28,
      marginBottom: 14,
      marginLeft: 0,
      marginRight: 0,
      pageWidth: '215.9mm',
      pageHeight: '279.4mm'
    }
  });
};
```

### 2. Payload comercial (alternativa)

```js
const {
  reportController,
  crystalFunctionsRuntime,
  reportEngineWkhtmltopdf
} = require('@crystal-node/runtime');

module.exports = async function (req, res) {
  const model = reportController.buildReportModel(
    req,
    __dirname,
    crystalFunctionsRuntime
  );

  await reportEngineWkhtmltopdf.renderReportPdf(model, res, {
    reportDir: __dirname,
    pdf: { marginTop: 28, marginBottom: 14 },
    // wkhtmltopdfPath: process.env.WKHTMLTOPDF_PATH
  });
};
```

### 3. Subpath require (equivalente)

```js
const buildModel = require('@crystal-node/runtime/report-controller-dotnetrequest-runtime');
const crystal = require('@crystal-node/runtime/crystal-functions-runtime');
const engine = require('@crystal-node/runtime/report-engine-weasyprint');

module.exports = async function (req, res) {
  const model = buildModel.buildReportModel(req, __dirname, crystal);
  await engine.renderReportPdf(model, res, {
    reportDir: __dirname,
    pdf: { marginTop: 26, marginBottom: 30, pageWidth: '210mm', pageHeight: '297mm' }
  });
};
```

### 4. App Express montando todas as pastas `*Report`

```js
'use strict';

const path = require('path');
const express = require('express');
const {
  mountReportRoutes,
  discoverReportRoutes
} = require('@crystal-node/runtime');

const app = express();
app.use(express.json({ limit: '20mb' }));

const rootDir = path.join(__dirname, 'src/core');

// Opcional: listar o que será montado
discoverReportRoutes(rootDir).forEach((r) => {
  console.log('POST', r.route, '→', r.relativePath);
});

mountReportRoutes(app, {
  rootDir,
  basePath: '/',
  method: 'post'
});

app.listen(process.env.PORT || 3000);
```

Exemplos no repositório:

- [`examples/sample-controller.js`](./examples/sample-controller.js)
- [`examples/express-mount.js`](./examples/express-mount.js)

Guia passo a passo: **[docs/migracao-manual.md](./docs/migracao-manual.md)**.

---

## Rotas automáticas

| Função | Uso |
|---|---|
| `discoverReportRoutes(rootDir, opts?)` | Lista pastas `*Report` e rotas derivadas |
| `mountReportRoutes(app, opts)` | Registra handlers no Express/`Router` |
| `createReportRouter(opts)` | Devolve um `Router` para `app.use('/api', …)` |
| `toRoutePath(relativeDir)` | Converte caminho de pasta → path HTTP |
| `stripReportSuffix(name)` | Remove o sufixo `Report` |

```js
const { createReportRouter } = require('@crystal-node/runtime');

app.use('/api', createReportRouter({
  rootDir: path.join(__dirname, 'src/core'),
  method: 'post'
}));
```

Documentação completa: **[docs/rotas-report.md](./docs/rotas-report.md)**.

---

## API do pacote

### Entrypoint principal

```js
const runtime = require('@crystal-node/runtime');
```

| Export | Descrição |
|---|---|
| `reportController` / `buildReportModel` | Payload comercial → `model` |
| `reportControllerDotnetrequest` / `buildDotnetrequestReportModel` | Payload legado/.NET → `model` |
| `crystalFunctionsRuntime` / `createCrystalFunctionsRuntime` | Helpers Crystal para Vash |
| `reportEngineDevbox` | PDF via `res.pdf` |
| `reportEnginePuppeteer` | PDF via Puppeteer |
| `reportEngineWkhtmltopdf` | PDF via wkhtmltopdf |
| `reportEngineWeasyprint` | PDF via WeasyPrint |
| `pdfChromeSuppress` | Suppress/header por página + merge |
| `discoverReportRoutes` / `mountReportRoutes` / `createReportRouter` | Rotas `*Report` |
| `renderReportPdf` | Atalho do engine **devbox** |

### Subpaths (tree-shake mental / require direto)

```text
@crystal-node/runtime/report-controller-runtime
@crystal-node/runtime/report-controller-dotnetrequest-runtime
@crystal-node/runtime/crystal-functions-runtime
@crystal-node/runtime/report-engine-devbox
@crystal-node/runtime/report-engine-puppeteer
@crystal-node/runtime/report-engine-wkhtmltopdf
@crystal-node/runtime/report-engine-weasyprint
@crystal-node/runtime/pdf-chrome-suppress
@crystal-node/runtime/report-routes-runtime
```

Tipagens: [`index.d.ts`](./index.d.ts).

---

## Opções de PDF

Passadas em `renderReportPdf(model, res, { reportDir, pdf, … })`:

| Campo (`pdf.*`) | Exemplo | Nota |
|---|---|---|
| `marginTop` / `marginBottom` / `marginLeft` / `marginRight` | `28` | mm (número) ou string com unidade |
| `pageWidth` / `pageHeight` | `'215.9mm'` / `'279.4mm'` | Letter; use `210mm`/`297mm` para A4 |
| `dpi` | `96` | wkhtmltopdf |
| `checkOs` | `false` | validação extra (quando aplicável) |

Opções por engine (caminhos, debug, launch do Chromium): ver [docs/engines-pdf.md](./docs/engines-pdf.md).

Variáveis úteis:

| Env | Engine |
|---|---|
| `REPORT_ENGINE_PUPPETEER_DEBUG=1` | Puppeteer (artefatos de debug) |
| `WKHTMLTOPDF_PATH` | caminho do binário wkhtmltopdf |
| `WEASYPRINT_PATH` | caminho do CLI WeasyPrint |

---

## Documentação

| Doc | Assunto |
|---|---|
| [docs/migracao-manual.md](./docs/migracao-manual.md) | Migração manual completa |
| [docs/engines-pdf.md](./docs/engines-pdf.md) | Engines, dependências, header/footer, debug |
| [docs/rotas-report.md](./docs/rotas-report.md) | API e convenção `*Report` |
| [docs/publicacao-npm.md](./docs/publicacao-npm.md) | Publicar no npm |
| [docs/copiar-para-repo.md](./docs/copiar-para-repo.md) | Copiar esta pasta → repo GitHub |
| [CHANGELOG.md](./CHANGELOG.md) | Histórico |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Como contribuir |
| [SPONSORS.md](./SPONSORS.md) | GitHub Sponsors |

---

## Scripts

```bash
npm test          # testes unitários
npm run pack:dry  # prévia do tarball npm
npm pack          # gera o .tgz
```

---

## Patrocínio

Manter fidelidade Crystal → HTML/PDF e quatro engines consome tempo contínuo.

Se o runtime te poupa trabalho em produção: **[github.com/sponsors/msmourao](https://github.com/sponsors/msmourao)** · [SPONSORS.md](./SPONSORS.md)

---

## Licença

MIT — [LICENSE](./LICENSE) · © Marcelo Mourão
