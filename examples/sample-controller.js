/**
 * Controller tipico de um relatorio migrado manualmente.
 *
 * Coloque em: <suaApp>/.../meuRelatorioReport/controller.js
 *
 * Dependencias na app hospedeira (escolha UM caminho):
 *
 *   Meta-pacote:
 *     npm install @crystal-node/runtime puppeteer vash
 *
 *   Individual (Puppeteer):
 *     npm install @crystal-node/engine-puppeteer @crystal-node/controller puppeteer vash
 *
 *   Devbox:
 *     npm install @crystal-node/engine-devbox
 *
 * Docs HTML: docs/instalacao.html
 */
'use strict';

// --- individual ---
const { reportControllerDotnetrequest } = require('@crystal-node/controller');
const { crystalFunctionsRuntime } = require('@crystal-node/core');
const reportEnginePuppeteer = require('@crystal-node/engine-puppeteer');

// --- equivalente via meta-pacote ---
// const {
//   reportControllerDotnetrequest,
//   crystalFunctionsRuntime,
//   reportEnginePuppeteer
// } = require('@crystal-node/runtime');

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
