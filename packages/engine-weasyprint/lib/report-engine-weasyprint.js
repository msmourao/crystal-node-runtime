/**
 * PDF engine backed by the WeasyPrint CLI (static HTML → PDF, sem JavaScript no PDF).
 *
 * Entry point:
 *   await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: {...} });
 *
 * Binário: options.weasyprintPath || WEASYPRINT_PATH || "weasyprint" || "python -m weasyprint".
 */
function isPlainRecord(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v);
}

function requireVash() {
    try {
        return require('vash');
    } catch (e) {
        e.message = 'report-engine-weasyprint precisa do pacote "vash" disponivel para renderizar os templates. ' + e.message;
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
    return '<!doctype html><html><head><meta charset="utf-8"></head><body>' + s + '</body></html>';
}

function replacePdfChromeSpan(html, id, className) {
    const re = new RegExp('<span\\b([^>]*)\\bid=["\\\']' + id + '["\\\']([^>]*)><\\/span>', 'gi');
    return html.replace(re, '<span class="' + className + '"></span>');
}

function convertPdfChromeForWeasyprint(html) {
    try {
        return require('@crystal-node/core/pdf-chrome-suppress').convertPdfChromeMarkers(html, 'weasyprint');
    } catch (e) {
        if (!html) return html;
        let out = String(html);
        out = replacePdfChromeSpan(out, 'page', 'weasy-page-number');
        out = replacePdfChromeSpan(out, 'sitepages', 'weasy-pages-number');
        out = out.replace(/\[page\]/gi, '<span class="weasy-page-number"></span>');
        out = out.replace(/\[(topage|sitepage|sitepages)\]/gi, '<span class="weasy-pages-number"></span>');
        return out;
    }
}

function normalizeMargin(value, fallbackMm) {
    const v = value == null || value === '' ? fallbackMm : value;
    if (typeof v === 'number') return String(v) + 'mm';
    if (typeof v === 'string') return /[a-z%]+$/i.test(v.trim()) ? v : v + 'mm';
    return String(fallbackMm) + 'mm';
}

function fileUrlForDirectory(reportDir) {
    const path = require('path');
    const url = require('url');
    const withSep = reportDir.endsWith(path.sep) ? reportDir : reportDir + path.sep;
    return url.pathToFileURL(withSep).href;
}

function injectBaseHref(html, reportDir) {
    const base = '<base href="' + fileUrlForDirectory(reportDir) + '">';
    if (/<base\s/i.test(html)) return html;
    if (/<head[\s>]/i.test(html)) {
        return html.replace(/<head(\s[^>]*)?>/i, function (m) { return m + base; });
    }
    return '<!doctype html><html><head><meta charset="utf-8">' + base + '</head><body>' + html + '</body></html>';
}

function buildWeasyPageCss(pdfIn, hasHeader, hasFooter) {
    const marginTop = normalizeMargin(pdfIn.marginTop, hasHeader ? 5 : 5);
    const marginBottom = normalizeMargin(pdfIn.marginBottom, hasFooter ? 5 : 5);
    const marginLeft = normalizeMargin(pdfIn.marginLeft, 0);
    const marginRight = normalizeMargin(pdfIn.marginRight, 0);
    let size = '';
    if (pdfIn.pageWidth || pdfIn.width || pdfIn.pageHeight || pdfIn.height) {
        size = 'size: ' + (pdfIn.pageWidth || pdfIn.width || '210mm') + ' ' + (pdfIn.pageHeight || pdfIn.height || '297mm') + ';';
    } else if (pdfIn.pageSize) {
        size = 'size: ' + String(pdfIn.pageSize) + ';';
    }
    return [
        '@page {',
        '  ' + size,
        '  margin-top: ' + marginTop + ';',
        '  margin-right: ' + marginRight + ';',
        '  margin-bottom: ' + marginBottom + ';',
        '  margin-left: ' + marginLeft + ';',
        // top-left + width:100%: @top-center shrink-to-fit colapsava chrome absolute (só o counter "2").
        '  @top-left { content: element(weasy-header); width: 100%; }',
        '  @bottom-left { content: element(weasy-footer); width: 100%; }',
        '}',
        // min-height = reserva Crystal da banda: running() sem altura colapsa position:absolute no footer.
        '.weasy-running-header { position: running(weasy-header); width: 100%; min-height: ' + marginTop + '; }',
        '.weasy-running-footer { position: running(weasy-footer); width: 100%; min-height: ' + marginBottom + '; }',
        '.weasy-chrome-root { position: relative; width: 100%; box-sizing: border-box; }',
        '.weasy-page-number::before { content: counter(page); }',
        '.weasy-pages-number::before { content: counter(pages); }'
    ].join('\n');
}

function loadPdfChromeSuppress() {
    try {
        return require('@crystal-node/core/pdf-chrome-suppress');
    } catch (e) {
        try {
            return require('@crystal-node/runtime/pdf-chrome-suppress');
        } catch (e2) {
            e.message = 'report-engine-weasyprint: precisa de @crystal-node/core (pdf-chrome-suppress). ' + e.message;
            throw e;
        }
    }
}

/**
 * Banda chrome Crystal usa CSS em `body { width; padding }`. No WeasyPrint o band HTML
 * vive dentro de `.weasy-running-*` (margin box), não no body do documento — remapear
 * body → .weasy-chrome-root para o canvas absoluto (logo/QUADRO/PG) alinhar.
 */
function wrapWeasyChromeBand(bandHtml) {
    let html = String(bandHtml || '');
    html = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, function (match, css) {
        const remapped = String(css || '').replace(/(^|})\s*body\s*\{/gi, '$1 .weasy-chrome-root {');
        return '<style>' + remapped + '</style>';
    });
    return '<div class="weasy-chrome-root" style="position:relative;width:100%;box-sizing:border-box;">' + html + '</div>';
}

function assembleDocument(bodyHtml, headerHtml, footerHtml, pdfIn, reportDir) {
    const hasHeader = !!(headerHtml && String(headerHtml).trim());
    const hasFooter = !!(footerHtml && String(footerHtml).trim());
    const pageCss = buildWeasyPageCss(pdfIn, hasHeader, hasFooter);
    const parts = [];
    parts.push('<!doctype html><html><head><meta charset="utf-8">');
    parts.push('<base href="' + fileUrlForDirectory(reportDir) + '">');
    parts.push('<style>' + pageCss + '</style>');
    parts.push('</head><body>');
    if (hasHeader) {
        parts.push('<div class="weasy-running-header">'
            + wrapWeasyChromeBand(convertPdfChromeForWeasyprint(headerHtml)) + '</div>');
    }
    if (hasFooter) {
        parts.push('<div class="weasy-running-footer">'
            + wrapWeasyChromeBand(convertPdfChromeForWeasyprint(footerHtml)) + '</div>');
    }
    parts.push(bodyHtml);
    parts.push('</body></html>');
    return injectBaseHref(ensureUtf8Meta(parts.join('\n')), reportDir);
}

/**
 * WeasyPrint não executa JS. Com data-cr-suppress-if:
 * renderiza o documento completo por faixa (header filtrado), extrai as páginas da faixa, merge.
 */
async function renderWeasyprintPerPageChrome(bodyHtml, headerHtml, footerHtml, pdfIn, reportDir, tmpDir, opts, debugDir, fs, path) {
    const chrome = loadPdfChromeSuppress();
    const countPdfIn = Object.assign({}, pdfIn, { marginTop: chrome.resolveMarginTopForPage(pdfIn, 1) });
    const blankHtml = assembleDocument(bodyHtml, '', '', countPdfIn, reportDir);
    const countInput = path.join(tmpDir, 'count.html');
    const countPdf = path.join(tmpDir, 'count.pdf');
    fs.writeFileSync(countInput, blankHtml, 'utf8');
    await runWeasyprint(countInput, countPdf, opts);
    const pageCount = await chrome.countPdfPages(fs.readFileSync(countPdf));
    // removeSuppressed: display:none dentro de position:running() falha no Weasy (QUADRO some).
    const plan = chrome.buildChromePagePlan(headerHtml || '', footerHtml || '', pageCount, {
        removeSuppressed: true
    });
    if (debugDir) {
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
        const sliceHtml = assembleDocument(bodyHtml, g.headerHtml, g.footerHtml, slicePdfIn, reportDir);
        const sliceIn = path.join(tmpDir, 'slice-' + g.from + '-' + g.to + '.html');
        const sliceOut = path.join(tmpDir, 'slice-' + g.from + '-' + g.to + '.pdf');
        fs.writeFileSync(sliceIn, sliceHtml, 'utf8');
        if (debugDir) {
            fs.writeFileSync(path.join(debugDir, 'slice-' + g.from + '-' + g.to + '.html'), sliceHtml, 'utf8');
        }
        await runWeasyprint(sliceIn, sliceOut, opts);
        const full = fs.readFileSync(sliceOut);
        const part = await chrome.extractPdfPageRange(full, g.from, g.to);
        if (part) parts.push(part);
    }
    return chrome.mergePdfBuffers(parts);
}

function resolveWeasyprintCommand(options) {
    const configured = (options && options.weasyprintPath)
        || process.env.WEASYPRINT_PATH
        || null;
    if (configured && String(configured).trim()) {
        const bin = String(configured).trim();
        // Allow "py -m weasyprint" / "python -m weasyprint" as a single config string.
        const parts = bin.split(/\s+/);
        if (parts.length >= 3 && (parts[1] === '-m') && /weasyprint/i.test(parts[2])) {
            return { command: parts[0], argsPrefix: parts.slice(1) };
        }
        return { command: bin, argsPrefix: [] };
    }
    // Prefer bare CLI when on PATH; fallback to python -m weasyprint.
    return { command: 'weasyprint', argsPrefix: [], fallback: { command: process.platform === 'win32' ? 'py' : 'python3', argsPrefix: ['-m', 'weasyprint'] } };
}

function runWeasyprint(inputHtmlPath, outputPdfPath, options) {
    const childProcess = require('child_process');
    const resolved = resolveWeasyprintCommand(options || {});

    function spawnOnce(command, argsPrefix) {
        const args = argsPrefix.concat([inputHtmlPath, outputPdfPath]);
        return new Promise(function (resolve, reject) {
            const child = childProcess.spawn(command, args, { windowsHide: true, shell: false });
            let stderr = '';
            child.stderr.on('data', function (chunk) { stderr += chunk.toString(); });
            child.on('error', function (err) {
                err.message = 'Falha ao iniciar WeasyPrint (' + command
                    + (argsPrefix.length ? ' ' + argsPrefix.join(' ') : '')
                    + '): ' + err.message
                    + '. Defina WEASYPRINT_PATH ou test.weasyprintPath (ex.: weasyprint ou py -m weasyprint).';
                err.code = err.code || 'ENOENT';
                reject(err);
            });
            child.on('close', function (code) {
                if (code === 0) return resolve();
                reject(new Error('WeasyPrint falhou com codigo ' + code + (stderr ? ': ' + stderr : '')));
            });
        });
    }

    return spawnOnce(resolved.command, resolved.argsPrefix).catch(function (err) {
        if (resolved.fallback && (err.code === 'ENOENT' || /ENOENT/i.test(String(err.message || '')))) {
            return spawnOnce(resolved.fallback.command, resolved.fallback.argsPrefix);
        }
        throw err;
    });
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

function writeDebugArtifacts(debugDir, fs, path, artifacts) {
    if (!debugDir) return;
    fs.mkdirSync(debugDir, { recursive: true });
    fs.writeFileSync(path.join(debugDir, 'rendered-weasy-document.html'), artifacts.html, 'utf8');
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

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crystal-node-weasy-'));
    const inputHtmlPath = path.join(tmpDir, 'report.html');
    const outputPdfPath = path.join(tmpDir, 'output.pdf');
    const headerInput = path.join(reportDir, 'report_header.html');
    const footerInput = path.join(reportDir, 'report_footer.html');

    const bodyHtml = renderTemplateFile(reportPath, model, fs);
    const headerHtml = hasUsableTemplate(headerInput, fs) ? renderTemplateFile(headerInput, model, fs) : '';
    const footerHtml = hasUsableTemplate(footerInput, fs) ? renderTemplateFile(footerInput, model, fs) : '';
    const pdfIn = isPlainRecord(opts.pdf) ? opts.pdf : {};
    const chrome = loadPdfChromeSuppress();
    const needsPerPageChrome = chrome.chromeHtmlHasPerPageSuppress(headerHtml)
        || chrome.chromeHtmlHasPerPageSuppress(footerHtml);
    const debugDir = opts.debug ? path.join(reportDir, 'weasyprint-debug', new Date().toISOString().replace(/[:.]/g, '-')) : null;

    let buffer;
    if (needsPerPageChrome) {
        writeDebugArtifacts(debugDir, fs, path, {
            html: '(per-page chrome; ver slice-*.html)',
            headerHtml: headerHtml,
            footerHtml: footerHtml
        });
        buffer = await renderWeasyprintPerPageChrome(
            bodyHtml, headerHtml, footerHtml, pdfIn, reportDir, tmpDir, opts, debugDir, fs, path);
        fs.writeFileSync(outputPdfPath, buffer);
    } else {
        const html = assembleDocument(bodyHtml, headerHtml, footerHtml, pdfIn, reportDir);
        fs.writeFileSync(inputHtmlPath, html, 'utf8');
        writeDebugArtifacts(debugDir, fs, path, { html: html, headerHtml: headerHtml, footerHtml: footerHtml });
        await runWeasyprint(inputHtmlPath, outputPdfPath, opts);
        buffer = fs.readFileSync(outputPdfPath);
    }
    return sendPdfResponse(res, buffer);
}

module.exports = {
    convertPdfChromeForWeasyprint,
    assembleDocument,
    renderReportPdf
};
