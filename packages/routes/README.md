# @crystal-node/routes

Descobre pastas `*Report` e monta rotas Express automaticamente.

```bash
npm install @crystal-node/routes express
```

```js
const { mountReportRoutes } = require('@crystal-node/routes');
mountReportRoutes(app, { rootDir: path.join(__dirname, 'reports'), basePath: '/reports' });
```

Docs: [site do projeto](https://msmourao.github.io/crystal-node-runtime/)
