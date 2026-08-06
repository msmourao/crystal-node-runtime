# @crystal-node/controller

Builders de model para relatórios migrados:

- payload comercial → `reportController` / `buildReportModel`
- body estilo .NET → `reportControllerDotnetrequest` / `buildDotnetrequestReportModel`

```bash
npm install @crystal-node/controller @crystal-node/core
```

```js
const { reportControllerDotnetrequest } = require('@crystal-node/controller');
const { crystalFunctionsRuntime } = require('@crystal-node/core');

const model = reportControllerDotnetrequest.buildReportModel(
  req,
  __dirname,
  crystalFunctionsRuntime
);
```

Docs: [site do projeto](https://msmourao.github.io/crystal-node-runtime/)
