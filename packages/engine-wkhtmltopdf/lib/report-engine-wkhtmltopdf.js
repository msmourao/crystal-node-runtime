/**
 * PDF engine backed directly by the wkhtmltopdf binary.
 *
 * Entry point:
 *   await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: {...} });
 */
function isPlainRecord(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v);
}

function requireVash() {
    try {
        return require('vash');
    } catch (e) {
        e.message = 'report-engine-wkhtmltopdf precisa do pacote "vash" disponivel para renderizar os templates. ' + e.message;
        throw e;
    }
}

function renderTemplateFile(filePath, model, fs) {
    const source = fs.readFileSync(filePath, 'utf8');
    const tpl = requireVash().compile(source, { filename: filePath });
    return String(tpl(model));
}

function hasUsableTemplate(filePath, fs) {
    try {
        return fs.existsSync(filePath) && fs.statSync(filePath).size > 32;
    } catch (e) {
        return false;
    }
}

function ensureUtf8Meta(html) {
    const s = String(html == null ? '' : html);
    if (/<meta\s+charset\s*=/i.test(s) || /<meta\s+http-equiv\s*=\s*["']?content-type/i.test(s)) {
        return s;
    }
    if (/<head[\s>]/i.test(s)) {
        return s.replace(/<head(\s[^>]*)?>/i, function (m) {
            return m + '<meta charset="utf-8">';
        });
    }
    if (/<html[\s>]/i.test(s)) {
        return s.replace(/<html(\s[^>]*)?>/i, function (m) {
            return m + '<head><meta charset="utf-8"></head>';
        });
    }
    return '<!doctype html><html><head><meta charset="utf-8"></head><body>' + s + '</body></html>';
}

function loadPdfChromeSuppress() {
    try {
        return require('@crystal-node/core/pdf-chrome-suppress');
    } catch (e) {
        try {
            return require('@crystal-node/runtime/pdf-chrome-suppress');
        } catch (e2) {
            return null;
        }
    }
}

function convertPdfChromeForWkhtmltopdf(html) {
    const chrome = loadPdfChromeSuppress();
    if (chrome && chrome.convertPdfChromeMarkers) {
        return chrome.convertPdfChromeMarkers(html, 'wkhtmltopdf');
    }
    if (!html) return html;
    let out = String(html);
    out = out.replace(/<span\b([^>]*)\bid=["']page["']([^>]*)><\/span>/gi, '[page]');
    out = out.replace(/<span\b([^>]*)\bid=["']sitepages["']([^>]*)><\/span>/gi, '[topage]');
    out = out.replace(/<span\b([^>]*\s)?data-cr-pdf-chrome=["']page["']([^>]*)><\/span>/gi, '[page]');
    out = out.replace(/<span\b([^>]*\s)?data-cr-pdf-chrome=["']sitepages["']([^>]*)><\/span>/gi, '[topage]');
    return out;
}

function normalizeMargin(value, fallbackMm) {
    const v = value == null || value === '' ? fallbackMm : value;
    if (typeof v === 'number') return String(v) + 'mm';
    if (typeof v === 'string') return /[a-z%]+$/i.test(v.trim()) ? v : v + 'mm';
    return String(fallbackMm) + 'mm';
}

function pushArg(args, name, value) {
    if (value == null || value === '' || value === false) return;
    args.push(name, String(value));
}

function buildWkhtmltopdfArgs(inputHtmlPath, outputPdfPath, pdfIn, headerPath, footerPath) {
    const args = ['--quiet', '--enable-local-file-access', '--encoding', 'utf-8', '--disable-smart-shrinking'];
    pushArg(args, '--page-width', pdfIn.pageWidth || pdfIn.width);
    pushArg(args, '--page-height', pdfIn.pageHeight || pdfIn.height);
    if (!pdfIn.pageWidth && !pdfIn.width && pdfIn.pageSize) pushArg(args, '--page-size', pdfIn.pageSize);
    pushArg(args, '--margin-top', normalizeMargin(pdfIn.marginTop, headerPath ? 5 : 5));
    pushArg(args, '--margin-bottom', normalizeMargin(pdfIn.marginBottom, footerPath ? 5 : 5));
    pushArg(args, '--margin-left', normalizeMargin(pdfIn.marginLeft, 0));
    pushArg(args, '--margin-right', normalizeMargin(pdfIn.marginRight, 0));
    pushArg(args, '--dpi', pdfIn.dpi);
    if (pdfIn.orientation) pushArg(args, '--orientation', pdfIn.orientation);
    if (headerPath) pushArg(args, '--header-html', headerPath);
    if (footerPath) pushArg(args, '--footer-html', footerPath);
    args.push(inputHtmlPath, outputPdfPath);
    return args;
}

function needsWkhtmlPerPageChrome(headerHtml, footerHtml, pdfIn) {
    const chrome = loadPdfChromeSuppress();
    if (!chrome) return false;
    const hasSuppress = chrome.chromeHtmlHasPerPageSuppress(headerHtml)
        || chrome.chromeHtmlHasPerPageSuppress(footerHtml);
    const first = pdfIn && pdfIn.marginTopFirstPage;
    const base = pdfIn && pdfIn.marginTop;
    const hasFirstMargin = first != null && first !== '' && String(first) !== String(base);
    return hasSuppress && hasFirstMargin;
}

async function renderWkhtmlPerPageChrome(html, headerHtml, footerHtml, pdfIn, tmpDir, opts, debugDir, fs, path) {
    const chrome = loadPdfChromeSuppress();
    const inputHtmlPath = path.join(tmpDir, 'report.html');
    fs.writeFileSync(inputHtmlPath, html, 'utf8');

    const countPdfIn = Object.assign({}, pdfIn, {
        marginTop: chrome.resolveMarginTopForPage(pdfIn, 1)
    });
    const countOut = path.join(tmpDir, 'count.pdf');
    const countArgs = buildWkhtmltopdfArgs(inputHtmlPath, countOut, countPdfIn, null, null);
    await runWkhtmltopdf(countArgs, opts);
    const pageCount = await chrome.countPdfPages(fs.readFileSync(countOut));
    const plan = chrome.buildChromePagePlan(headerHtml || '', footerHtml || '', pageCount, { wkhtml: true });
    if (debugDir) {
        fs.mkdirSync(debugDir, { recursive: true });
        fs.writeFileSync(path.join(debugDir, 'chrome-page-plan.json'), JSON.stringify({
            pageCount: pageCount,
            plan: plan.map(function (g) {
                return {
                    from: g.from,
                    to: g.to,
                    marginTop: chrome.resolveMarginTopForChromeGroup
                        ? chrome.resolveMarginTopForChromeGroup(pdfIn, g)
                        : chrome.resolveMarginTopForPage(pdfIn, g.from)
                };
            })
        }, null, 2), 'utf8');
    }

    const parts = [];
    for (let i = 0; i < plan.length; i++) {
        const g = plan[i];
        const groupMargin = chrome.resolveMarginTopForChromeGroup
            ? chrome.resolveMarginTopForChromeGroup(pdfIn, g)
            : chrome.resolveMarginTopForPage(pdfIn, g.from);
        const slicePdfIn = Object.assign({}, pdfIn, {
            marginTop: groupMargin
        });
        const hPath = g.headerHtml && String(g.headerHtml).trim()
            ? path.join(tmpDir, 'header-' + g.from + '-' + g.to + '.html')
            : null;
        const fPath = g.footerHtml && String(g.footerHtml).trim()
            ? path.join(tmpDir, 'footer-' + g.from + '-' + g.to + '.html')
            : null;
        if (hPath) fs.writeFileSync(hPath, ensureUtf8Meta(g.headerHtml), 'utf8');
        if (fPath) fs.writeFileSync(fPath, ensureUtf8Meta(g.footerHtml), 'utf8');
        const sliceOut = path.join(tmpDir, 'slice-' + g.from + '-' + g.to + '.pdf');
        const args = buildWkhtmltopdfArgs(inputHtmlPath, sliceOut, slicePdfIn, hPath, fPath);
        await runWkhtmltopdf(args, opts);
        const part = await chrome.extractPdfPageRange(fs.readFileSync(sliceOut), g.from, g.to);
        if (part) parts.push(part);
    }
    return chrome.mergePdfBuffers(parts);
}

function sendPdfResponse(res, buffer) {
    if (!res) return buffer;
    if (typeof res.setHeader === 'function') {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Length', buffer.length);
    } else if (typeof res.type === 'function') {
        res.type('application/pdf');
    }
    if (typeof res.send === 'function') return res.send(buffer);
    if (typeof res.end === 'function') return res.end(buffer);
    return buffer;
}

function defaultWkhtmltopdfCandidates() {
    const path = require('path');
    return [
        path.join('C:', 'Program Files', 'wkhtmltopdf', 'bin', 'wkhtmltopdf.exe'),
        path.join('C:', 'Program Files (x86)', 'wkhtmltopdf', 'bin', 'wkhtmltopdf.exe')
    ];
}

function resolveWkhtmltopdfBin(options) {
    const fs = require('fs');
    const fromOpt = options && options.wkhtmltopdfPath;
    if (fromOpt && String(fromOpt).trim()) return String(fromOpt).trim();
    const fromEnv = process.env.WKHTMLTOPDF_PATH;
    if (fromEnv && String(fromEnv).trim()) return String(fromEnv).trim();
    const candidates = defaultWkhtmltopdfCandidates();
    for (let i = 0; i < candidates.length; i++) {
        try {
            if (fs.existsSync(candidates[i])) return candidates[i];
        } catch (e) { /* ignore */ }
    }
    return 'wkhtmltopdf';
}

function runWkhtmltopdf(args, options) {
    const childProcess = require('child_process');
    const bin = resolveWkhtmltopdfBin(options || {});
    return new Promise(function (resolve, reject) {
        const child = childProcess.spawn(bin, args, { windowsHide: true });
        let stderr = '';
        child.stderr.on('data', function (chunk) { stderr += chunk.toString(); });
        child.on('error', function (err) {
            err.message = 'Falha ao iniciar wkhtmltopdf (' + bin + '): ' + err.message
                + '. Defina WKHTMLTOPDF_PATH ou test.wkhtmltopdfPath (ex.: C:\\\\Program Files\\\\wkhtmltopdf\\\\bin\\\\wkhtmltopdf.exe).';
            reject(err);
        });
        child.on('close', function (code) {
            if (code === 0) return resolve();
            reject(new Error('wkhtmltopdf falhou com codigo ' + code + (stderr ? ': ' + stderr : '')));
        });
    });
}

function writeDebugArtifacts(debugDir, fs, path, artifacts) {
    if (!debugDir) return;
    fs.mkdirSync(debugDir, { recursive: true });
    fs.writeFileSync(path.join(debugDir, 'wkhtmltopdf-args.json'), JSON.stringify(artifacts.args, null, 2), 'utf8');
    fs.writeFileSync(path.join(debugDir, 'rendered-report-document.html'), artifacts.html, 'utf8');
    fs.writeFileSync(path.join(debugDir, 'rendered-header.html'), artifacts.headerHtml || '', 'utf8');
    fs.writeFileSync(path.join(debugDir, 'rendered-footer.html'), artifacts.footerHtml || '', 'utf8');
}

async function renderReportPdf(model, res, options) {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const opts = isPlainRecord(options) ? options : {};
    const reportDir = opts.reportDir;
    if (!reportDir) throw new Error('renderReportPdf: options.reportDir e obrigatorio.');
    if (!model || typeof model !== 'object') throw new Error('renderReportPdf: model parseado e obrigatorio.');

    const reportPath = path.join(reportDir, 'report.html');
    if (!fs.existsSync(reportPath)) throw new Error('renderReportPdf: report.html nao encontrado em ' + reportDir + '.');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crystal-node-wkhtml-'));
    const inputHtmlPath = path.join(tmpDir, 'report.html');
    const outputPdfPath = path.join(tmpDir, 'output.pdf');
    const headerInput = path.join(reportDir, 'report_header.html');
    const footerInput = path.join(reportDir, 'report_footer.html');
    const headerOutput = hasUsableTemplate(headerInput, fs) ? path.join(tmpDir, 'header.html') : null;
    const footerOutput = hasUsableTemplate(footerInput, fs) ? path.join(tmpDir, 'footer.html') : null;

    const html = ensureUtf8Meta(renderTemplateFile(reportPath, model, fs));
    const headerRaw = headerOutput ? renderTemplateFile(headerInput, model, fs) : '';
    const footerRaw = footerOutput ? renderTemplateFile(footerInput, model, fs) : '';
    const headerHtml = headerOutput ? ensureUtf8Meta(convertPdfChromeForWkhtmltopdf(headerRaw)) : '';
    const footerHtml = footerOutput ? ensureUtf8Meta(convertPdfChromeForWkhtmltopdf(footerRaw)) : '';
    fs.writeFileSync(inputHtmlPath, html, 'utf8');

    const pdfIn = isPlainRecord(opts.pdf) ? opts.pdf : {};
    const debugDir = opts.debug ? path.join(reportDir, 'wkhtmltopdf-debug', new Date().toISOString().replace(/[:.]/g, '-')) : null;

    let buffer;
    if (needsWkhtmlPerPageChrome(headerRaw || headerHtml, footerRaw || footerHtml, pdfIn)) {
        writeDebugArtifacts(debugDir, fs, path, {
            args: ['(per-page chrome; ver chrome-page-plan.json)'],
            html: html,
            headerHtml: headerHtml,
            footerHtml: footerHtml
        });
        buffer = await renderWkhtmlPerPageChrome(
            html, headerHtml, footerHtml, pdfIn, tmpDir, opts, debugDir, fs, path);
        fs.writeFileSync(outputPdfPath, buffer);
    } else {
        if (headerOutput) fs.writeFileSync(headerOutput, headerHtml, 'utf8');
        if (footerOutput) fs.writeFileSync(footerOutput, footerHtml, 'utf8');
        const args = buildWkhtmltopdfArgs(inputHtmlPath, outputPdfPath, pdfIn, headerOutput, footerOutput);
        writeDebugArtifacts(debugDir, fs, path, { args: args, html: html, headerHtml: headerHtml, footerHtml: footerHtml });
        await runWkhtmltopdf(args, opts);
        buffer = fs.readFileSync(outputPdfPath);
    }
    return sendPdfResponse(res, buffer);
}

module.exports = {
    convertPdfChromeForWkhtmltopdf,
    buildWkhtmltopdfArgs,
    resolveWkhtmltopdfBin,
    renderReportPdf
};
