'use strict';

const assert = require('assert');
const path = require('path');
const {
  stripReportSuffix,
  toRoutePath,
  discoverReportRoutes,
  mountReportRoutes
} = require('../packages/routes/lib/report-routes-runtime.js');

const fixturesRoot = path.join(__dirname, 'fixtures', 'reports');

function testStrip() {
  assert.strictEqual(stripReportSuffix('cienciaReport'), 'ciencia');
  assert.strictEqual(stripReportSuffix('adesaoCampanhaReport'), 'adesaoCampanha');
  assert.strictEqual(stripReportSuffix('ReportOnly'), 'ReportOnly'); // nao termina com Report
  assert.strictEqual(stripReportSuffix('fooReport'), 'foo');
  assert.strictEqual(stripReportSuffix('Report'), 'Report'); // nome == sufixo -> nao remove
  assert.strictEqual(stripReportSuffix('financeiro'), 'financeiro');
}

function testToRoutePath() {
  assert.strictEqual(
    toRoutePath('lotes/dicon/termo/cienciaReport'),
    '/lotes/dicon/termo/ciencia'
  );
  assert.strictEqual(
    toRoutePath('financeiro/extratoReport', { basePath: '/api/reports' }),
    '/api/reports/financeiro/extrato'
  );
}

function testDiscover() {
  const routes = discoverReportRoutes(fixturesRoot);
  const map = Object.create(null);
  routes.forEach(function (r) { map[r.route] = r; });

  assert.ok(map['/lotes/dicon/termo/ciencia'], 'ciencia route');
  assert.ok(map['/lotes/dicon/termo/adesaoCampanha'], 'adesaoCampanha route');
  assert.ok(map['/financeiro/extrato'], 'extrato route');
  assert.strictEqual(routes.length, 3);
  assert.ok(map['/lotes/dicon/termo/ciencia'].hasController);
  assert.ok(map['/lotes/dicon/termo/ciencia'].controllerPath.endsWith('controller.js'));
}

function testMount() {
  const registered = [];
  const fakeApp = {
    post: function (route, handler) {
      registered.push({ method: 'post', route: route, handler: handler });
    }
  };

  const discovered = mountReportRoutes(fakeApp, {
    rootDir: fixturesRoot,
    method: 'post'
  });

  assert.strictEqual(discovered.length, 3);
  assert.strictEqual(registered.length, 3);
  const routes = registered.map(function (r) { return r.route; }).sort();
  assert.deepStrictEqual(routes, [
    '/financeiro/extrato',
    '/lotes/dicon/termo/adesaoCampanha',
    '/lotes/dicon/termo/ciencia'
  ]);
  registered.forEach(function (r) {
    assert.strictEqual(typeof r.handler, 'function');
  });
}

testStrip();
testToRoutePath();
testDiscover();
testMount();
console.log('ok: report-routes-runtime tests passed');
