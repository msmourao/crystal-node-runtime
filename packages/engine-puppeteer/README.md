# @crystal-node/engine-puppeteer

Engine PDF via Puppeteer (Chromium). Puxa automaticamente `@crystal-node/core`.

```bash
npm install @crystal-node/engine-puppeteer puppeteer vash
# opcional, suppress/merge por página:
npm install pdf-lib
```

```js
const reportEngine = require('@crystal-node/engine-puppeteer');
await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: { ... } });
```

Docs: [site do projeto](https://msmourao.github.io/crystal-node-runtime/)
