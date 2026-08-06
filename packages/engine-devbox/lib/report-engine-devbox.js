/**
 * PDF engine backed by the legacy devbox response adapter (res.pdf).
 *
 * Entry point:
 *   await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: {...} });
 */
function isPlainRecord(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v);
}

function loadReportPdfOptions(reportDir, fs, path) {
    const file = path.join(reportDir, 'crystal-pdf.json');
    if (!fs.existsSync(file)) return {};
    try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        return isPlainRecord(raw) ? raw : {};
    } catch (e) {
        return {};
    }
}

function applyReportPdfPageOpts(pdfOpts) {
    if (!pdfOpts || typeof pdfOpts !== 'object') return pdfOpts;
    if (pdfOpts.checkOs === undefined) pdfOpts.checkOs = false;
    return pdfOpts;
}

function attachHeaderFooter(pdfOpts, reportDir, fs, path, defaults) {
    const d = isPlainRecord(defaults) ? defaults : {};
    const headerPath = path.join(reportDir, 'report_header.html');
    const footerPath = path.join(reportDir, 'report_footer.html');
    if (fs.existsSync(headerPath) && fs.statSync(headerPath).size > 32) {
        pdfOpts.header = headerPath;
        if (pdfOpts.marginTop == null) {
            pdfOpts.marginTop = d.marginTop != null ? d.marginTop : 5;
        }
    } else {
        pdfOpts.header = false;
        if (pdfOpts.marginTop == null) pdfOpts.marginTop = 5;
    }
    if (fs.existsSync(footerPath) && fs.statSync(footerPath).size > 32) {
        pdfOpts.footer = footerPath;
        if (pdfOpts.marginBottom == null) {
            pdfOpts.marginBottom = d.marginBottom != null ? d.marginBottom : 5;
        }
    } else {
        pdfOpts.footer = false;
        if (pdfOpts.marginBottom == null) pdfOpts.marginBottom = 5;
    }
    return pdfOpts;
}

/**
 * Renders the already parsed model using the devbox res.pdf adapter.
 *
 * @param {object} model parsed model from report-controller-runtime.js
 * @param {object} res devbox response object, must expose res.pdf
 * @param {object} options
 * @param {string} options.reportDir report folder (__dirname)
 * @param {object} [options.pdf] wkhtmltopdf/pdfOpts options
 */
async function renderReportPdf(model, res, options) {
    const path = require('path');
    const fs = require('fs');
    const opts = isPlainRecord(options) ? options : {};
    const reportDir = opts.reportDir;
    if (!reportDir) throw new Error('renderReportPdf: options.reportDir e obrigatorio.');
    if (!model || typeof model !== 'object') {
        throw new Error('renderReportPdf: model parseado e obrigatorio.');
    }
    const pdfIn = isPlainRecord(opts.pdf) ? opts.pdf : {};

    // Chrome com data-cr-suppress-if + marginTopFirstPage: delegar ao engine wkhtml (faixas + merge).
    try {
        const chrome = require('@crystal-node/core/pdf-chrome-suppress');
        const headerPath = path.join(reportDir, 'report_header.html');
        const headerPeek = fs.existsSync(headerPath) ? fs.readFileSync(headerPath, 'utf8') : '';
        const first = pdfIn.marginTopFirstPage;
        const needsPerPage = chrome.chromeHtmlHasPerPageSuppress(headerPeek)
            && first != null && first !== ''
            && String(first) !== String(pdfIn.marginTop);
        if (needsPerPage) {
            return require('@crystal-node/engine-wkhtmltopdf').renderReportPdf(model, res, opts);
        }
    } catch (e) {
        /* fallback res.pdf */
    }

    if (!res || typeof res.pdf !== 'function') {
        throw new Error('renderReportPdf: res.pdf (devbox) e obrigatorio.');
    }
    const pdfOpts = Object.assign({
        data: model,
        marginLeft: 0,
        marginRight: 0,
        checkOs: false
    }, pdfIn);
    if (pdfOpts.data == null) pdfOpts.data = model;
    applyReportPdfPageOpts(pdfOpts);
    attachHeaderFooter(pdfOpts, reportDir, fs, path, {
        marginTop: pdfIn.marginTopFirstPage != null ? pdfIn.marginTopFirstPage : pdfIn.marginTop,
        marginBottom: pdfIn.marginBottom
    });
    await res.pdf(reportDir, pdfOpts);
}

async function renderCrystalReportPdf(model, res, reportDir) {
    const path = require('path');
    const fs = require('fs');
    const pdfMeta = loadReportPdfOptions(reportDir, fs, path);
    await renderReportPdf(model, res, {
        reportDir: reportDir,
        pdf: {
            marginLeft: pdfMeta.marginLeft != null ? pdfMeta.marginLeft : 0,
            marginRight: pdfMeta.marginRight != null ? pdfMeta.marginRight : 0,
            marginTop: pdfMeta.marginTop,
            marginBottom: pdfMeta.marginBottom,
            pageWidth: pdfMeta.pageWidth,
            pageHeight: pdfMeta.pageHeight,
            checkOs: pdfMeta.checkOs === undefined ? false : pdfMeta.checkOs,
            dpi: pdfMeta.dpi
        }
    });
}

module.exports = {
    loadReportPdfOptions,
    loadCrystalPdfOptions: loadReportPdfOptions,
    applyReportPdfPageOpts,
    applyCrystalPdfPageOpts: applyReportPdfPageOpts,
    attachHeaderFooter,
    renderReportPdf,
    renderCrystalReportPdf
};
