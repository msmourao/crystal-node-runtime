'use strict';

const core = require('@crystal-node/core');
const controller = require('@crystal-node/controller');
const reportEngineDevbox = require('@crystal-node/engine-devbox/report-engine-devbox');
const crystalControllerRuntime = require('@crystal-node/engine-devbox/crystal-controller-runtime');
const reportEnginePuppeteer = require('@crystal-node/engine-puppeteer');
const reportEngineWkhtmltopdf = require('@crystal-node/engine-wkhtmltopdf');
const reportEngineWeasyprint = require('@crystal-node/engine-weasyprint');
const reportRoutesRuntime = require('@crystal-node/routes');

module.exports = {
  // Controllers / model builders
  reportController: controller.reportController,
  reportControllerDotnetrequest: controller.reportControllerDotnetrequest,
  buildReportModel: controller.buildReportModel,
  buildDotnetrequestReportModel: controller.buildDotnetrequestReportModel,

  // Crystal helpers for Vash templates
  crystalFunctionsRuntime: core.crystalFunctionsRuntime,
  createCrystalFunctionsRuntime: core.createCrystalFunctionsRuntime,

  // PDF engines
  reportEngineDevbox: reportEngineDevbox,
  reportEnginePuppeteer: reportEnginePuppeteer,
  reportEngineWkhtmltopdf: reportEngineWkhtmltopdf,
  reportEngineWeasyprint: reportEngineWeasyprint,
  pdfChromeSuppress: core.pdfChromeSuppress,
  renderReportPdf: reportEngineDevbox.renderReportPdf,

  // Compatibility wrapper (controller + devbox)
  crystalControllerRuntime: crystalControllerRuntime,

  // Auto-rotas a partir de pastas *Report
  reportRoutes: reportRoutesRuntime,
  discoverReportRoutes: reportRoutesRuntime.discoverReportRoutes,
  mountReportRoutes: reportRoutesRuntime.mountReportRoutes,
  createReportRouter: reportRoutesRuntime.createReportRouter,
  toRoutePath: reportRoutesRuntime.toRoutePath,
  stripReportSuffix: reportRoutesRuntime.stripReportSuffix
};
