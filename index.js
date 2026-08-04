'use strict';

const crystalFunctionsRuntime = require('./lib/crystal-functions-runtime.js');
const reportControllerRuntime = require('./lib/report-controller-runtime.js');
const reportControllerDotnetrequestRuntime = require('./lib/report-controller-dotnetrequest-runtime.js');
const reportEngineDevbox = require('./lib/report-engine-devbox.js');
const reportEnginePuppeteer = require('./lib/report-engine-puppeteer.js');
const reportEngineWkhtmltopdf = require('./lib/report-engine-wkhtmltopdf.js');
const reportEngineWeasyprint = require('./lib/report-engine-weasyprint.js');
const reportRoutesRuntime = require('./lib/report-routes-runtime.js');

module.exports = {
  // Controllers / model builders
  reportController: reportControllerRuntime,
  reportControllerDotnetrequest: reportControllerDotnetrequestRuntime,
  buildReportModel: reportControllerRuntime.buildReportModel,
  buildDotnetrequestReportModel: reportControllerDotnetrequestRuntime.buildReportModel,

  // Crystal helpers for Vash templates
  crystalFunctionsRuntime: crystalFunctionsRuntime,
  createCrystalFunctionsRuntime: crystalFunctionsRuntime.createRuntime,

  // PDF engines (instale as deps do engine escolhido na app hospedeira)
  reportEngineDevbox: reportEngineDevbox,
  reportEnginePuppeteer: reportEnginePuppeteer,
  reportEngineWkhtmltopdf: reportEngineWkhtmltopdf,
  reportEngineWeasyprint: reportEngineWeasyprint,
  pdfChromeSuppress: require('./lib/pdf-chrome-suppress.js'),
  renderReportPdf: reportEngineDevbox.renderReportPdf,

  // Auto-rotas a partir de pastas *Report
  reportRoutes: reportRoutesRuntime,
  discoverReportRoutes: reportRoutesRuntime.discoverReportRoutes,
  mountReportRoutes: reportRoutesRuntime.mountReportRoutes,
  createReportRouter: reportRoutesRuntime.createReportRouter,
  toRoutePath: reportRoutesRuntime.toRoutePath,
  stripReportSuffix: reportRoutesRuntime.stripReportSuffix
};
