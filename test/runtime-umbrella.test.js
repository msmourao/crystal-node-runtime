'use strict';

const assert = require('assert');
const path = require('path');

// Garante que o workspace resolve os pacotes internos.
const runtime = require('@crystal-node/runtime');
const core = require('@crystal-node/core');
const controller = require('@crystal-node/controller');
const routes = require('@crystal-node/routes');
const puppeteerEngine = require('@crystal-node/engine-puppeteer');
const viaSubpath = require('@crystal-node/runtime/report-engine-puppeteer');

assert.ok(runtime.crystalFunctionsRuntime);
assert.ok(runtime.reportControllerDotnetrequest);
assert.ok(typeof runtime.mountReportRoutes === 'function');
assert.ok(typeof runtime.reportEnginePuppeteer.renderReportPdf === 'function');
assert.strictEqual(runtime.pdfChromeSuppress, core.pdfChromeSuppress);
assert.strictEqual(runtime.reportController, controller.reportController);
assert.strictEqual(runtime.discoverReportRoutes, routes.discoverReportRoutes);
assert.strictEqual(runtime.reportEnginePuppeteer, puppeteerEngine);
assert.strictEqual(viaSubpath, puppeteerEngine);

const fixturesRoot = path.join(__dirname, 'fixtures', 'reports');
const found = runtime.discoverReportRoutes(fixturesRoot);
assert.ok(found.length >= 3);

console.log('ok: runtime-umbrella tests passed');
