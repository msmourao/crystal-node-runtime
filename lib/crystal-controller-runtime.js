// Compatibility wrapper. New code should compose:
//   report-controller-dotnetrequest-runtime.js + crystal-functions-runtime.js + report-engine-devbox.js
const controllerRuntime = require('./report-controller-dotnetrequest-runtime.js');
const devboxEngine = require('./report-engine-devbox.js');

async function renderReportPdf(req, res, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const reportDir = opts.reportDir;
    const crystalFunctionsRuntime = opts.templateRuntime || opts.crystalFunctionsRuntime;
    const model = opts.model
        ? opts.model
        : controllerRuntime.buildReportModel(req, reportDir, crystalFunctionsRuntime, opts.modelOptions);
    await devboxEngine.renderReportPdf(model, res, {
        reportDir: reportDir,
        pdf: opts.pdf
    });
}

async function renderCrystalReportPdf(req, res, reportDir, crystalFunctionsRuntime) {
    const path = require('path');
    const fs = require('fs');
    const pdfMeta = devboxEngine.loadCrystalPdfOptions(reportDir, fs, path);
    const model = controllerRuntime.buildReportModel(req, reportDir, crystalFunctionsRuntime, pdfMeta);
    await devboxEngine.renderCrystalReportPdf(model, res, reportDir);
}

module.exports = Object.assign({}, controllerRuntime, {
    loadCrystalPdfOptions: devboxEngine.loadCrystalPdfOptions,
    applyCrystalPdfPageOpts: devboxEngine.applyCrystalPdfPageOpts,
    attachHeaderFooter: devboxEngine.attachHeaderFooter,
    renderReportPdf,
    renderCrystalReportPdf
});
