/**
 * Exemplo minimo: monta automaticamente todas as pastas *Report sob ./reports.
 *
 * Dependencias:
 *   npm install express @crystal-node/routes
 *   # ou: npm install express @crystal-node/runtime
 */
'use strict';

const path = require('path');
const express = require('express');
const { mountReportRoutes, discoverReportRoutes } = require('@crystal-node/routes');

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
