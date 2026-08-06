/**
 * PDF engine backed by Puppeteer.
 *
 * Entry point is intentionally the same as report-engine-wkhtmltopdf.js:
 *   await reportEngine.renderReportPdf(model, res, { reportDir: __dirname, pdf: {...} });
 *
 * The destination project must provide puppeteer and vash.
 */
function isPlainRecord(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v);
}

function hasUsableTemplate(filePath, fs) {
    try {
        return fs.existsSync(filePath) && fs.statSync(filePath).size > 32;
    } catch (e) {
        return false;
    }
}

function requireVash() {
    try {
        return require('vash');
    } catch (e) {
        e.message = 'report-engine-puppeteer precisa do pacote "vash" disponivel para renderizar os templates. ' + e.message;
        throw e;
    }
}

function requirePuppeteer() {
    try {
        return require('puppeteer');
    } catch (e) {
        e.message = 'report-engine-puppeteer precisa do pacote "puppeteer" disponivel no ambiente de destino. ' + e.message;
        throw e;
    }
}

function renderTemplateSource(source, filePath, model) {
    const vash = requireVash();
    const tpl = vash.compile(source, { filename: filePath });
    return String(tpl(model));
}

function renderTemplateFile(filePath, model, fs) {
    const source = fs.readFileSync(filePath, 'utf8');
    return renderTemplateSource(source, filePath, model);
}

function fileUrlForDirectory(reportDir) {
    const path = require('path');
    const url = require('url');
    const withSep = reportDir.endsWith(path.sep) ? reportDir : reportDir + path.sep;
    return url.pathToFileURL(withSep).href;
}

function injectBaseHref(html, reportDir) {
    const base = '<base href="' + fileUrlForDirectory(reportDir) + '">';
    if (/<base\s/i.test(html)) {
        return html;
    }
    if (/<head[\s>]/i.test(html)) {
        return html.replace(/<head(\s[^>]*)?>/i, function (m) { return m + base; });
    }
    if (/<html[\s>]/i.test(html)) {
        return html.replace(/<html(\s[^>]*)?>/i, function (m) { return m + '<head>' + base + '</head>'; });
    }
    return '<!doctype html><html><head><meta charset="utf-8">' + base + '</head><body>' + html + '</body></html>';
}

function replacePdfChromeSpan(html, id, className) {
    const re = new RegExp('<span\\b([^>]*)\\bid=["\\\']' + id + '["\\\']([^>]*)><\\/span>', 'gi');
    return html.replace(re, '<span class="' + className + '"></span>');
}

function convertPdfChromeForPuppeteer(html) {
    try {
        return require('@crystal-node/core/pdf-chrome-suppress').convertPdfChromeMarkers(html, 'puppeteer');
    } catch (e) {
        if (!html) return html;
        let out = String(html);
        out = replacePdfChromeSpan(out, 'page', 'pageNumber');
        out = replacePdfChromeSpan(out, 'sitepages', 'totalPages');
        out = out.replace(/\[page\]/gi, '<span class="pageNumber"></span>');
        out = out.replace(/\[(topage|sitepage|sitepages)\]/gi, '<span class="totalPages"></span>');
        return out;
    }
}

function normalizeMargin(value, fallbackMm) {
    const v = value == null || value === '' ? fallbackMm : value;
    if (typeof v === 'number') return String(v) + 'mm';
    if (typeof v === 'string') {
        return /[a-z%]+$/i.test(v.trim()) ? v : v + 'mm';
    }
    return String(fallbackMm) + 'mm';
}

function resolvePdfScale(pdfIn) {
    if (pdfIn.scale !== undefined && pdfIn.scale !== null && pdfIn.scale !== '') {
        const explicit = Number(pdfIn.scale);
        return isNaN(explicit) ? 1 : explicit;
    }
    return 1;
}

function resolveHeaderFooterScale(pdfIn, options) {
    const opts = isPlainRecord(options) ? options : {};
    const coeff = Number(opts.twipsToPxCoefficient);
    if (!isNaN(coeff) && coeff > 0 && coeff !== 1) {
        return 0.75 / coeff;
    }
    // coeff===1 (geometria Crystal 96dpi): não encolher o chrome — 0.75 empilhava "PG"+"[page]"+"/" em artefatos tipo "PCpa/4".
    if (!isNaN(coeff) && coeff === 1) {
        return 1;
    }
    return resolvePdfScale(pdfIn);
}

function formatScale(n) {
    return Number(n).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

function scaleCssLengthToken(token, unit, scale) {
    const n = Number(token);
    if (isNaN(n) || n === 0) return token + unit;
    return formatScale(n * scale) + unit;
}

function scaleHeaderFooterCssLengths(html, scale) {
    if (!html || scale === 1) return html;
    return String(html).replace(/(-?(?:\d+(?:\.\d+)?|\.\d+))(px|pt|mm|cm|in)\b/gi, function (match, n, unit) {
        return scaleCssLengthToken(n, unit, scale);
    });
}

function normalizeCssDeclarations(css) {
    if (!css) return '';
    css = String(css).trim();
    if (css && css.charAt(css.length - 1) !== ';') css += ';';
    return css;
}

function mergeCssDeclarations(first, second) {
    return normalizeCssDeclarations(first) + normalizeCssDeclarations(second);
}

function escapeStyleAttribute(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function extractInlineableStyles(html) {
    const result = { body: '', classes: {}, attributeRules: [] };
    String(html || '').replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, function (match, css) {
        css.replace(/([^{}]+)\{([^{}]*)\}/g, function (ruleMatch, selectorText, declarations) {
            const selectors = String(selectorText || '').split(',');
            for (let i = 0; i < selectors.length; i++) {
                const selector = selectors[i].trim();
                if (!selector) continue;
                if (selector.toLowerCase() === 'body') {
                    result.body = mergeCssDeclarations(result.body, declarations);
                    continue;
                }
                const classMatch = selector.match(/^\.(preserve|[A-Za-z0-9_-]+)$/);
                if (classMatch) {
                    const className = classMatch[1];
                    result.classes[className] = mergeCssDeclarations(result.classes[className], declarations);
                    continue;
                }
                // [data-section="PageHeaderSection1"] > div.obj:not(.line) — Chromium headerTemplate
                // ignora <style> externo; preservar como regras aplicadas por match no inline.
                if (selector.indexOf('[') >= 0 || selector.indexOf(':') >= 0 || selector.indexOf(' ') >= 0) {
                    result.attributeRules.push({
                        selector: selector,
                        css: normalizeCssDeclarations(declarations)
                    });
                }
            }
        });
        return match;
    });
    return result;
}

/** Match simplificado para selectors do chrome Crystal (data-section / class / :not). */
function elementMatchesChromeSelector(tagName, attrs, selector) {
    const sel = String(selector || '').trim();
    if (!sel) return false;
    // Só o sujeito final (após > ou espaço).
    const parts = sel.split(/\s*>\s*|\s+/);
    const subject = parts[parts.length - 1];
    const tagMatch = subject.match(/^([a-zA-Z][\w-]*)/);
    if (tagMatch && String(tagName || '').toLowerCase() !== tagMatch[1].toLowerCase()) {
        return false;
    }
    const dataSection = sel.match(/\[data-section\s*=\s*(["'])([^"']+)\1\]/i);
    if (dataSection) {
        const chrome = loadPdfChromeSuppress();
        const actual = chrome.getHtmlAttribute(attrs, 'data-section');
        if (String(actual || '') !== dataSection[2]) return false;
        // Selector no ancestral [data-section=…] > div.obj — sujeito é o filho.
        if (/\[data-section/i.test(subject)) {
            return true;
        }
    }
    const classNeed = subject.match(/\.([A-Za-z0-9_-]+)/);
    if (classNeed) {
        const chrome = loadPdfChromeSuppress();
        const cls = chrome.getHtmlAttribute(attrs, 'class') || '';
        if ((' ' + cls + ' ').indexOf(' ' + classNeed[1] + ' ') < 0) return false;
    }
    if (/:not\(\s*\.line\s*\)/i.test(subject)) {
        const chrome = loadPdfChromeSuppress();
        const cls = chrome.getHtmlAttribute(attrs, 'class') || '';
        if ((' ' + cls + ' ').indexOf(' line ') >= 0) return false;
    }
    return true;
}

function addStyleToTagAttrs(attrs, styleToAdd) {
    const add = normalizeCssDeclarations(styleToAdd);
    if (!add) return attrs;
    const styleRe = /\sstyle=(["'])([\s\S]*?)\1/i;
    if (styleRe.test(attrs)) {
        return attrs.replace(styleRe, function (match, quote, existing) {
            const merged = mergeCssDeclarations(add, existing);
            return ' style=' + quote + merged + quote;
        });
    }
    return attrs + ' style="' + escapeStyleAttribute(add) + '"';
}

function inlineHeaderFooterStyles(html) {
    if (!html) return html;
    const styles = extractInlineableStyles(html);
    let out = String(html).replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
    // Quote-aware: data-cr-suppress-if='page > 1' contém ">" — [^>]* partia a tag e
    // removia height das .section → logo/título sobrepostos no headerTemplate.
    const chrome = loadPdfChromeSuppress();
    // Secções chrome são irmãs: currentSection = último data-section aberto.
    let currentSection = null;
    let rebuilt = '';
    let idx = 0;
    while (idx < out.length) {
        const tag = chrome.findNextHtmlOpenTag(out, idx);
        if (!tag) {
            rebuilt += out.slice(idx);
            break;
        }
        rebuilt += out.slice(idx, tag.start);
        const ds = chrome.getHtmlAttribute(tag.attrs, 'data-section');
        if (ds) currentSection = ds;

        let classCss = '';
        const classValue = chrome.getHtmlAttribute(tag.attrs, 'class');
        if (classValue) {
            const classes = String(classValue || '').split(/\s+/);
            for (let c = 0; c < classes.length; c++) {
                const cls = classes[c];
                if (styles.classes[cls]) classCss = mergeCssDeclarations(classCss, styles.classes[cls]);
            }
        }
        // Regras com atributo: aplicar se a secção actual casar.
        for (let r = 0; r < styles.attributeRules.length; r++) {
            const rule = styles.attributeRules[r];
            const want = rule.selector.match(/\[data-section\s*=\s*(["'])([^"']+)\1\]/i);
            if (want) {
                const here = chrome.getHtmlAttribute(tag.attrs, 'data-section');
                const ancestorOk = here === want[2] || currentSection === want[2];
                if (!ancestorOk) continue;
            }
            if (elementMatchesChromeSelector(tag.tagName, tag.attrs, rule.selector)) {
                classCss = mergeCssDeclarations(classCss, rule.css);
            }
        }
        if (classCss) {
            rebuilt += '<' + tag.tagName + addStyleToTagAttrs(tag.attrs, classCss) + '>';
        } else {
            rebuilt += tag.full;
        }
        idx = tag.end;
    }
    out = rebuilt;
    // Chromium headerTemplate default font-size:0 — forçar tamanho legível na raiz.
    const rootCss = mergeCssDeclarations(
        'font-size:10px;margin:0;padding:0;width:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact;',
        styles.body
    );
    out = '<div style="' + escapeStyleAttribute(rootCss) + '">' + out + '</div>';
    return out;
}

function wrapHeaderFooterForScale(html, scale) {
    if (!html) return html;
    return inlineHeaderFooterStyles(scaleHeaderFooterCssLengths(html, scale));
}

function buildPuppeteerPdfOptions(pdfIn, headerHtml, footerHtml, options) {
    const scale = resolvePdfScale(pdfIn);
    const headerFooterScale = resolveHeaderFooterScale(pdfIn, options);
    const hasHeader = !!headerHtml;
    const hasFooter = !!footerHtml;
    const marginTop = hasHeader
        ? normalizeMargin(pdfIn.marginTop, 5)
        : normalizeMargin(pdfIn.marginTop, 5);
    const marginBottom = hasFooter
        ? normalizeMargin(pdfIn.marginBottom, 5)
        : normalizeMargin(pdfIn.marginBottom, 5);

    const out = {
        printBackground: pdfIn.printBackground !== undefined ? !!pdfIn.printBackground : true,
        displayHeaderFooter: hasHeader || hasFooter,
        margin: {
            top: marginTop,
            right: normalizeMargin(pdfIn.marginRight, 0),
            bottom: marginBottom,
            left: normalizeMargin(pdfIn.marginLeft, 0)
        }
    };

    if (pdfIn.pageWidth || pdfIn.width) out.width = pdfIn.pageWidth || pdfIn.width;
    if (pdfIn.pageHeight || pdfIn.height) out.height = pdfIn.pageHeight || pdfIn.height;
    if (!out.width && !out.height && pdfIn.format) out.format = pdfIn.format;
    if (pdfIn.landscape !== undefined) out.landscape = !!pdfIn.landscape;
    if (scale !== 1 || pdfIn.scale !== undefined) out.scale = scale;
    if (pdfIn.preferCSSPageSize !== undefined) out.preferCSSPageSize = !!pdfIn.preferCSSPageSize;
    if (pdfIn.path) out.path = pdfIn.path;
    if (out.displayHeaderFooter) {
        out.headerTemplate = hasHeader ? wrapHeaderFooterForScale(headerHtml, headerFooterScale) : '<div></div>';
        out.footerTemplate = hasFooter ? wrapHeaderFooterForScale(footerHtml, headerFooterScale) : '<div></div>';
    }
    return out;
}

function sanitizeForJson(value, depth) {
    if (depth == null) depth = 0;
    if (depth > 6) return '[MaxDepth]';
    if (value == null) return value;
    if (typeof value === 'function') return '[Function]';
    if (typeof value !== 'object') return value;
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer && Buffer.isBuffer(value)) {
        return '[Buffer length=' + value.length + ']';
    }
    if (value instanceof Error) {
        return { name: value.name, message: value.message, stack: value.stack };
    }
    if (Array.isArray(value)) {
        return value.map(function (item) { return sanitizeForJson(item, depth + 1); });
    }
    const out = {};
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (key === 'puppeteer' || key === 'browser' || key === 'page') {
            out[key] = '[' + key + ']';
        } else if ((key === 'headerTemplate' || key === 'footerTemplate') && typeof value[key] === 'string') {
            out[key] = '[HTML length=' + value[key].length + ']';
        } else {
            out[key] = sanitizeForJson(value[key], depth + 1);
        }
    }
    return out;
}

function writeTextFile(fs, path, filePath, text) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, text == null ? '' : String(text), 'utf8');
}

function writeJsonFile(fs, path, filePath, value) {
    writeTextFile(fs, path, filePath, JSON.stringify(sanitizeForJson(value), null, 2) + '\n');
}

function makeDebugRunId() {
    return new Date().toISOString().replace(/[:.]/g, '-');
}

function createDebugContext(opts, reportDir, fs, path) {
    const pdf = isPlainRecord(opts.pdf) ? opts.pdf : {};
    const envEnabled = process && process.env && process.env.REPORT_ENGINE_PUPPETEER_DEBUG === '1';
    const debugOpt = opts.debug !== undefined ? opts.debug : (pdf.debug !== undefined ? pdf.debug : envEnabled);
    if (!debugOpt) return null;

    let baseDir = process && process.env ? process.env.REPORT_ENGINE_PUPPETEER_DEBUG_DIR : null;
    if (typeof debugOpt === 'string' && debugOpt) {
        baseDir = debugOpt;
    } else if (isPlainRecord(debugOpt) && debugOpt.dir) {
        baseDir = debugOpt.dir;
    } else if (!baseDir) {
        baseDir = path.join(reportDir, 'puppeteer-debug');
    }

    const runId = isPlainRecord(debugOpt) && debugOpt.runId ? String(debugOpt.runId) : makeDebugRunId();
    const dir = path.isAbsolute(baseDir) ? path.join(baseDir, runId) : path.join(reportDir, baseDir, runId);
    fs.mkdirSync(dir, { recursive: true });
    return {
        dir: dir,
        writePdf: !(isPlainRecord(debugOpt) && debugOpt.writePdf === false)
    };
}

function buildHtmlPreview(title, html, reportDir) {
    return '<!doctype html><html><head><meta charset="utf-8"><base href="'
        + fileUrlForDirectory(reportDir)
        + '"><title>'
        + title.replace(/[<>&"]/g, function (ch) {
            return ch === '<' ? '&lt;' : (ch === '>' ? '&gt;' : (ch === '&' ? '&amp;' : '&quot;'));
        })
        + '</title><style>body{margin:0;padding:16px;background:#f6f6f6;} .debug-frame{background:#fff;border:1px solid #999;min-height:80px;}</style></head><body><div class="debug-frame">'
        + (html || '')
        + '</div></body></html>';
}

function writeInitialDebugArtifacts(debug, fs, path, artifacts) {
    if (!debug) return;
    writeJsonFile(fs, path, path.join(debug.dir, 'input-pdf-options.json'), artifacts.pdfIn);
    writeJsonFile(fs, path, path.join(debug.dir, 'resolved-puppeteer-options.json'), artifacts.pdfOptions);
    writeJsonFile(fs, path, path.join(debug.dir, 'paths.json'), {
        reportDir: artifacts.reportDir,
        reportPath: artifacts.reportPath,
        headerPath: artifacts.headerPath,
        footerPath: artifacts.footerPath
    });
    writeJsonFile(fs, path, path.join(debug.dir, 'scaling.json'), artifacts.scaling);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-report-body.html'), artifacts.bodyHtml);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-report-document.html'), artifacts.documentHtml);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-header-original.html'), artifacts.headerOriginalHtml);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-header-puppeteer-template.html'), artifacts.headerTemplateHtml);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-header-preview.html'), buildHtmlPreview('Puppeteer header preview', artifacts.headerTemplateHtml, artifacts.reportDir));
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-footer-original.html'), artifacts.footerOriginalHtml);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-footer-puppeteer-template.html'), artifacts.footerTemplateHtml);
    writeTextFile(fs, path, path.join(debug.dir, 'rendered-footer-preview.html'), buildHtmlPreview('Puppeteer footer preview', artifacts.footerTemplateHtml, artifacts.reportDir));
    if (typeof console !== 'undefined' && console.log) {
        console.log('[report-engine-puppeteer] debug artifacts: ' + debug.dir);
    }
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

function loadPdfChromeSuppress() {
    try {
        return require('@crystal-node/core/pdf-chrome-suppress');
    } catch (e) {
        try {
            return require('@crystal-node/runtime/pdf-chrome-suppress');
        } catch (e2) {
            e.message = 'report-engine-puppeteer: precisa de @crystal-node/core (pdf-chrome-suppress). ' + e.message;
            throw e;
        }
    }
}

async function preparePuppeteerPage(html, options, debug) {
    const puppeteer = options.puppeteer || requirePuppeteer();
    const launchOptions = isPlainRecord(options.puppeteerLaunch)
        ? options.puppeteerLaunch
        : { args: ['--no-sandbox', '--disable-setuid-sandbox'] };
    const browser = await puppeteer.launch(launchOptions);
    const page = await browser.newPage();
    if (options.viewport) {
        await page.setViewport(options.viewport);
    }
    if (debug) {
        const env = {
            node: process.version,
            platform: process.platform,
            arch: process.arch,
            puppeteerPackageVersion: puppeteer && puppeteer.package ? puppeteer.package.version : undefined,
            browserVersion: typeof browser.version === 'function' ? await browser.version() : undefined,
            launchOptions: launchOptions,
            viewport: typeof page.viewport === 'function' ? page.viewport() : undefined,
            waitUntil: options.waitUntil || 'networkidle0',
            emulateMediaType: options.emulateMediaType || null
        };
        writeJsonFile(require('fs'), require('path'), require('path').join(debug.dir, 'environment.json'), env);
    }
    if (options.emulateMediaType) {
        await page.emulateMediaType(options.emulateMediaType);
    }
    await page.setContent(html, { waitUntil: options.waitUntil || 'networkidle0' });
    if (debug) {
        const metrics = await page.evaluate(function () {
            function rectOf(el) {
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return { x: r.x, y: r.y, width: r.width, height: r.height, top: r.top, left: r.left, right: r.right, bottom: r.bottom };
            }
            const bodyStyle = window.getComputedStyle(document.body);
            const doc = document.documentElement;
            return {
                url: window.location.href,
                innerWidth: window.innerWidth,
                innerHeight: window.innerHeight,
                devicePixelRatio: window.devicePixelRatio,
                documentElement: {
                    clientWidth: doc.clientWidth,
                    clientHeight: doc.clientHeight,
                    scrollWidth: doc.scrollWidth,
                    scrollHeight: doc.scrollHeight,
                    rect: rectOf(doc)
                },
                body: {
                    clientWidth: document.body.clientWidth,
                    clientHeight: document.body.clientHeight,
                    scrollWidth: document.body.scrollWidth,
                    scrollHeight: document.body.scrollHeight,
                    rect: rectOf(document.body),
                    computed: {
                        width: bodyStyle.width,
                        height: bodyStyle.height,
                        margin: bodyStyle.margin,
                        fontSize: bodyStyle.fontSize,
                        lineHeight: bodyStyle.lineHeight
                    }
                }
            };
        });
        writeJsonFile(require('fs'), require('path'), require('path').join(debug.dir, 'layout-metrics.json'), metrics);
    }
    if (page.evaluateHandle) {
        try {
            await page.evaluateHandle('document.fonts && document.fonts.ready');
        } catch (e) {
            /* best-effort font wait */
        }
    }
    return { browser: browser, page: page };
}

async function renderHtmlWithPuppeteer(html, pdfOptions, options, debug) {
    const prepared = await preparePuppeteerPage(html, options, debug);
    try {
        const buffer = await prepared.page.pdf(pdfOptions);
        if (debug && debug.writePdf) {
            require('fs').writeFileSync(require('path').join(debug.dir, 'output.pdf'), buffer);
        }
        return buffer;
    } finally {
        await prepared.browser.close();
    }
}

/**
 * Puppeteer não executa JS em headerTemplate. Com data-cr-suppress-if:
 * 1) PDF com chrome vazio (mesmas margens) → page count
 * 2) faixas consecutivas com o mesmo header filtrado
 * 3) merge (pdf-lib)
 */
async function renderHtmlWithPuppeteerPerPageChrome(html, pdfIn, headerHtml, footerHtml, options, debug) {
    const chrome = loadPdfChromeSuppress();
    const prepared = await preparePuppeteerPage(html, options, debug);
    try {
        const blankChrome = '<div></div>';
        const firstMarginPdf = Object.assign({}, pdfIn, {
            marginTop: chrome.resolveMarginTopForPage(pdfIn, 1)
        });
        const countOptions = buildPuppeteerPdfOptions(firstMarginPdf, blankChrome, blankChrome, options);
        countOptions.displayHeaderFooter = !!(headerHtml || footerHtml);
        if (countOptions.displayHeaderFooter) {
            countOptions.headerTemplate = blankChrome;
            countOptions.footerTemplate = blankChrome;
        }
        const countPdf = await prepared.page.pdf(countOptions);
        const pageCount = await chrome.countPdfPages(countPdf);
        const plan = chrome.buildChromePagePlan(headerHtml || '', footerHtml || '', pageCount);
        if (debug) {
            writeJsonFile(require('fs'), require('path'), require('path').join(debug.dir, 'chrome-page-plan.json'), {
                pageCount: pageCount,
                plan: plan.map(function (g) {
                    return {
                        from: g.from,
                        to: g.to,
                        marginTop: chrome.resolveMarginTopForChromeGroup
                            ? chrome.resolveMarginTopForChromeGroup(pdfIn, g)
                            : chrome.resolveMarginTopForPage(pdfIn, g.from),
                        headerLength: (g.headerHtml || '').length,
                        footerLength: (g.footerHtml || '').length
                    };
                })
            });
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
            const sliceOpts = buildPuppeteerPdfOptions(slicePdfIn, g.headerHtml, g.footerHtml, options);
            // Não usar pageRanges: com marginTopFirstPage ≠ marginTop a paginação muda e
            // Page.printToPDF falha com "Page range exceeds page count". Igual ao wkhtml:
            // PDF completo da faixa + extractPdfPageRange (com clamp).
            const full = await prepared.page.pdf(sliceOpts);
            const part = await chrome.extractPdfPageRange(full, g.from, g.to);
            if (part) parts.push(part);
        }
        const buffer = await chrome.mergePdfBuffers(parts);
        if (debug && debug.writePdf) {
            require('fs').writeFileSync(require('path').join(debug.dir, 'output.pdf'), buffer);
        }
        return buffer;
    } finally {
        await prepared.browser.close();
    }
}

/**
 * Renders the already parsed model using Puppeteer.
 *
 * @param {object} model parsed model from report-controller-runtime.js
 * @param {object} res Express-like response object; optional when caller wants the returned buffer
 * @param {object} options
 * @param {string} options.reportDir report folder (__dirname)
 * @param {object} [options.pdf] Puppeteer-compatible page.pdf options plus marginTop/marginBottom in mm
 * @returns {Promise<Buffer|any>} PDF buffer, or the return value of res.send/res.end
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

    const reportPath = path.join(reportDir, 'report.html');
    if (!fs.existsSync(reportPath)) {
        throw new Error('renderReportPdf: report.html nao encontrado em ' + reportDir + '.');
    }

    const bodyHtml = renderTemplateFile(reportPath, model, fs);
    const html = injectBaseHref(bodyHtml, reportDir);
    const headerPath = path.join(reportDir, 'report_header.html');
    const footerPath = path.join(reportDir, 'report_footer.html');
    const headerOriginalHtml = hasUsableTemplate(headerPath, fs)
        ? renderTemplateFile(headerPath, model, fs)
        : '';
    const footerOriginalHtml = hasUsableTemplate(footerPath, fs)
        ? renderTemplateFile(footerPath, model, fs)
        : '';
    const chrome = loadPdfChromeSuppress();
    const headerTemplateHtml = headerOriginalHtml ? convertPdfChromeForPuppeteer(headerOriginalHtml) : '';
    const footerTemplateHtml = footerOriginalHtml ? convertPdfChromeForPuppeteer(footerOriginalHtml) : '';
    const needsPerPageChrome = chrome.chromeHtmlHasPerPageSuppress(headerTemplateHtml)
        || chrome.chromeHtmlHasPerPageSuppress(footerTemplateHtml);
    const pdfIn = isPlainRecord(opts.pdf) ? opts.pdf : {};
    const pdfOptions = buildPuppeteerPdfOptions(pdfIn, headerTemplateHtml, footerTemplateHtml, opts);
    const headerFooterScale = resolveHeaderFooterScale(pdfIn, opts);
    const debug = createDebugContext(opts, reportDir, fs, path);
    writeInitialDebugArtifacts(debug, fs, path, {
        reportDir: reportDir,
        reportPath: reportPath,
        headerPath: headerPath,
        footerPath: footerPath,
        pdfIn: pdfIn,
        pdfOptions: pdfOptions,
        bodyHtml: bodyHtml,
        documentHtml: html,
        headerOriginalHtml: headerOriginalHtml,
        headerTemplateHtml: pdfOptions.headerTemplate || '',
        footerOriginalHtml: footerOriginalHtml,
        footerTemplateHtml: pdfOptions.footerTemplate || '',
        scaling: {
            twipsToPxCoefficient: opts.twipsToPxCoefficient == null ? null : Number(opts.twipsToPxCoefficient),
            pdfScale: resolvePdfScale(pdfIn),
            headerFooterScale: headerFooterScale,
            headerFooterScaleStrategy: 'pdf-points-css-lengths-inline-styles',
            perPageChromeSuppress: needsPerPageChrome
        }
    });
    const buffer = needsPerPageChrome
        ? await renderHtmlWithPuppeteerPerPageChrome(html, pdfIn, headerTemplateHtml, footerTemplateHtml, opts, debug)
        : await renderHtmlWithPuppeteer(html, pdfOptions, opts, debug);
    return sendPdfResponse(res, buffer);
}

module.exports = {
    convertPdfChromeForPuppeteer,
    resolvePdfScale,
    resolveHeaderFooterScale,
    scaleHeaderFooterCssLengths,
    inlineHeaderFooterStyles,
    wrapHeaderFooterForScale,
    buildPuppeteerPdfOptions,
    createDebugContext,
    renderReportPdf
};
