/**
 * Controller tipico de um relatorio migrado manualmente.
 *
 * Coloque em: <suaApp>/.../meuRelatorioReport/controller.js
 *
 * Dependencias na app hospedeira (escolha UM engine):
 *   Devbox:      npm install @crystal-node/runtime
 *                (precisa de res.pdf no framework)
 *   Puppeteer:   npm install @crystal-node/runtime puppeteer vash
 *                (+ pdf-lib se usar suppress por pagina)
 *   wkhtmltopdf: npm install @crystal-node/runtime vash
 *                + binario wkhtmltopdf no PATH
 *   WeasyPrint:  npm install @crystal-node/runtime vash pdf-lib
 *                + Python/WeasyPrint no sistema
 *
 * Docs: README.md · docs/engines-pdf.md · docs/migracao-manual.md
 */
'use strict';

const {
  reportControllerDotnetrequest,
  crystalFunctionsRuntime,
  reportEnginePuppeteer
  // reportEngineDevbox,
  // reportEngineWkhtmltopdf,
  // reportEngineWeasyprint
} = require('@crystal-node/runtime');

// Alternativa com subpath:
// const reportEngine = require('@crystal-node/runtime/report-engine-puppeteer');

module.exports = async function (req, res) {
  const reportDir = __dirname;

  const model = reportControllerDotnetrequest.buildReportModel(
    req,
    reportDir,
    crystalFunctionsRuntime,
    {
      // opcional:
      // subreportDatasourceKeys: { MassaDados: 'Detalhe' }
    }
  );

  await reportEnginePuppeteer.renderReportPdf(model, res, {
    reportDir: reportDir,
    pdf: {
      marginTop: 28,
      marginBottom: 14,
      marginLeft: 0,
      marginRight: 0,
      pageWidth: '215.9mm',
      pageHeight: '279.4mm',
      checkOs: false
    }
  });
};
