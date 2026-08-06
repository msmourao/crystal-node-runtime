'use strict';

const reportEngineDevbox = require('./lib/report-engine-devbox.js');
const crystalControllerRuntime = require('./lib/crystal-controller-runtime.js');

module.exports = Object.assign({}, reportEngineDevbox, {
  reportEngineDevbox: reportEngineDevbox,
  crystalControllerRuntime: crystalControllerRuntime,
  renderReportPdf: reportEngineDevbox.renderReportPdf,
  renderCrystalReportPdf: reportEngineDevbox.renderCrystalReportPdf
});
