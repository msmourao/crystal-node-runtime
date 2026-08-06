'use strict';

const crystalFunctionsRuntime = require('./lib/crystal-functions-runtime.js');
const pdfChromeSuppress = require('./lib/pdf-chrome-suppress.js');

module.exports = {
  crystalFunctionsRuntime: crystalFunctionsRuntime,
  createCrystalFunctionsRuntime: crystalFunctionsRuntime.createRuntime,
  pdfChromeSuppress: pdfChromeSuppress,
  // atalhos frequentes do chrome suppress
  convertPdfChromeMarkers: pdfChromeSuppress.convertPdfChromeMarkers,
  chromeHtmlHasPerPageSuppress: pdfChromeSuppress.chromeHtmlHasPerPageSuppress,
  applySuppressForPage: pdfChromeSuppress.applySuppressForPage,
  evaluateSuppressExpression: pdfChromeSuppress.evaluateSuppressExpression
};
