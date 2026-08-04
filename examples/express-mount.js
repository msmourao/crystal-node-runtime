/**
 * Exemplo minimo: monta automaticamente todas as pastas *Report sob ./reports.
 *
 * Dependencias:
 *   npm install express @crystal-node/runtime
 *
 * Cada controller.js dentro de *Report escolhe o proprio engine PDF
 * (ver examples/sample-controller.js e docs/engines-pdf.md).
 */
'use strict';

const path = require('path');
const express = require('express');
const { mountReportRoutes, discoverReportRoutes } = require('@crystal-node/runtime');

const app = express();
app.use(express.json({ limit: '20mb' }));

const reportsRoot = path.join(__dirname, 'reports');

const found = discoverReportRoutes(reportsRoot, { basePath: '/reports' });
console.log('Rotas descobertas:');
found.forEach(function (r) {
  console.log('  POST', r.route, '->', r.relativePath + '/controller.js');
});

mountReportRoutes(app, {
  rootDir: reportsRoot,
  basePath: '/reports',
  method: 'post'
});

const port = process.env.PORT || 3000;
app.listen(port, function () {
  console.log('listening on http://localhost:' + port);
});
