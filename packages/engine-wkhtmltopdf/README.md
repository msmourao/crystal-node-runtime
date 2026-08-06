# @crystal-node/engine-wkhtmltopdf

Engine PDF via binário wkhtmltopdf. Puxa automaticamente `@crystal-node/core`.

```bash
npm install @crystal-node/engine-wkhtmltopdf vash
# + binário wkhtmltopdf no PATH do SO
```

```js
const reportEngine = require('@crystal-node/engine-wkhtmltopdf');
await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: { ... } });
```

Docs: [site do projeto](https://msmourao.github.io/crystal-node-runtime/)
