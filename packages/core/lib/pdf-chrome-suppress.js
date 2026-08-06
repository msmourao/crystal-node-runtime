/**
 * Avaliação de data-cr-suppress-if em HTML de header/footer PDF.
 *
 * O scaffolder emite secções com atributo data-cr-suppress-if="page >= 3" (etc.),
 * materializado pelo Vash. wkhtmltopdf avalia via script + ?page=; Puppeteer/WeasyPrint
 * usam applySuppressForPage + render por faixa de páginas.
 */
'use strict';

function chromeHtmlHasPerPageSuppress(html) {
    return /data-cr-suppress-if\s*=/i.test(String(html || ''));
}

/** Script wkhtml: preenche data-cr-pdf-chrome / #page a partir de ?page=&topage= (fiável; o token [page] falha com frequência). */
var WkhtmlPageNumberFillScript =
    '<script data-cr-pdf-chrome-fill="1">\n'
    + '(function () {\n'
    + '  function q(name) {\n'
    + '    var m = String(document.location.search || \'\').match(new RegExp(\'[?&]\' + name + \'=([^&]*)\'));\n'
    + '    return m ? decodeURIComponent(m[1].replace(/\\+/g, \' \')) : null;\n'
    + '  }\n'
    + '  var page = parseInt(q(\'page\') || q(\'sitepage\') || \'1\', 10);\n'
    + '  var topage = parseInt(q(\'topage\') || q(\'sitepages\') || String(page), 10);\n'
    + '  if (isNaN(page)) page = 1;\n'
    + '  if (isNaN(topage)) topage = page;\n'
    + '  function fill(sel, val) {\n'
    + '    var nodes = document.querySelectorAll(sel);\n'
    + '    for (var i = 0; i < nodes.length; i++) {\n'
    + '      var el = nodes[i];\n'
    + '      var len = el.getAttribute(\'data-length\');\n'
    + '      var s = String(val);\n'
    + '      if (len && /^\\d+$/.test(len)) {\n'
    + '        var n = parseInt(len, 10);\n'
    + '        while (s.length < n) s = \'0\' + s;\n'
    + '      }\n'
    + '      el.textContent = s;\n'
    + '    }\n'
    + '  }\n'
    + '  fill(\'span[data-cr-pdf-chrome="page"], span#page\', page);\n'
    + '  fill(\'span[data-cr-pdf-chrome="sitepages"], span#sitepages\', topage);\n'
    + '})();\n'
    + '</script>';

function htmlHasPdfPageChromeMarkers(html) {
    var s = String(html || '');
    return /data-cr-pdf-chrome\s*=/i.test(s)
        || /id=["']page["']/i.test(s)
        || /id=["']sitepages["']/i.test(s)
        || /\[page\]/i.test(s)
        || /\[topage\]/i.test(s)
        || /\[sitepages\]/i.test(s);
}

function ensureWkhtmlPageNumberFill(html) {
    var out = String(html || '');
    if (!htmlHasPdfPageChromeMarkers(out)) return out;
    if (/data-cr-pdf-chrome-fill\s*=/i.test(out)) return out;
    // Tokens nativos → spans (o fill por query string é o contrato fiável).
    out = out.replace(/\[page\]/gi, '<span data-cr-pdf-chrome="page" id="page"></span>');
    out = out.replace(/\[(topage|sitepage|sitepages)\]/gi, '<span data-cr-pdf-chrome="sitepages" id="sitepages"></span>');
    return out + '\n' + WkhtmlPageNumberFillScript;
}

/** Converte marcadores neutros data-cr-pdf-chrome / #page para o formato do engine. */
function convertPdfChromeMarkers(html, engine) {
    if (!html) return html;
    let out = String(html);
    const mode = String(engine || '').toLowerCase();

    function replaceDataCr(which, replacement) {
        const re = new RegExp(
            '<span\\b([^>]*)\\bdata-cr-pdf-chrome=["\\\']' + which + '["\\\']([^>]*)>\\s*<\\/span>',
            'gi'
        );
        out = out.replace(re, replacement);
    }

    function replaceId(id, replacement) {
        const re = new RegExp('<span\\b([^>]*)\\bid=["\\\']' + id + '["\\\']([^>]*)>\\s*<\\/span>', 'gi');
        out = out.replace(re, replacement);
    }

    if (mode === 'wkhtml' || mode === 'wkhtmltopdf' || mode === 'devbox') {
        // Manter spans + preencher via ?page= (não depender do token [page] do binário).
        return ensureWkhtmlPageNumberFill(out);
    }
    if (mode === 'puppeteer') {
        replaceDataCr('page', '<span class="pageNumber"></span>');
        replaceDataCr('sitepages', '<span class="totalPages"></span>');
        replaceId('page', '<span class="pageNumber"></span>');
        replaceId('sitepages', '<span class="totalPages"></span>');
        out = out.replace(/\[page\]/gi, '<span class="pageNumber"></span>');
        out = out.replace(/\[(topage|sitepage|sitepages)\]/gi, '<span class="totalPages"></span>');
        return out;
    }
    if (mode === 'weasy' || mode === 'weasyprint') {
        replaceDataCr('page', '<span class="weasy-page-number"></span>');
        replaceDataCr('sitepages', '<span class="weasy-pages-number"></span>');
        replaceId('page', '<span class="weasy-page-number"></span>');
        replaceId('sitepages', '<span class="weasy-pages-number"></span>');
        out = out.replace(/\[page\]/gi, '<span class="weasy-page-number"></span>');
        out = out.replace(/\[(topage|sitepage|sitepages)\]/gi, '<span class="weasy-pages-number"></span>');
        return out;
    }
    return out;
}

function resolveMarginTopForPage(pdfIn, page) {
    const pdf = pdfIn && typeof pdfIn === 'object' ? pdfIn : {};
    const base = pdf.marginTop;
    const first = pdf.marginTopFirstPage;
    if (page <= 1 && first != null && first !== '') return first;
    return base;
}

/**
 * Estima margem PDF (mm) a partir do HTML do chrome já filtrado (display:none aplicado).
 * Soma height/min-height das .section visíveis + spacer cr-chrome-page-margin-*.
 * Evita reservar altura de CLAUSULAS nas páginas do QUADRO RESUMO.
 */
function estimateChromeBandMarginMm(bandHtml, fallbackMm) {
    const fallback = fallbackMm != null && fallbackMm !== '' ? Number(fallbackMm) : 5;
    const html = String(bandHtml || '');
    if (!html.trim()) {
        return Number.isFinite(fallback) ? fallback : 5;
    }

    // Quote-aware: data-cr-suppress-if='page >= 3' contém ">" — não usar [^>]*.
    let totalPx = 0;
    let i = 0;
    while (i < html.length) {
        const tag = findNextHtmlOpenTag(html, i);
        if (!tag) break;
        i = tag.end;
        const cls = getHtmlAttribute(tag.attrs, 'class') || '';
        const styleMatch = String(tag.attrs || '').match(/\sstyle\s*=\s*(["'])([\s\S]*?)\1/i);
        const style = styleMatch ? styleMatch[2] : '';
        if (/display\s*:\s*none/i.test(style)) continue;

        const isSpacer = /\bcr-chrome-page-margin-(?:top|bottom)\b/i.test(cls);
        const isSection = getHtmlAttribute(tag.attrs, 'data-section') != null;
        if (!isSpacer && !isSection) continue;

        const h = parseCssPxLength(style, 'height') || parseCssPxLength(style, 'min-height') || 0;
        totalPx += h;
    }

    if (totalPx <= 0) {
        return Number.isFinite(fallback) ? fallback : 5;
    }

    // Mesma fórmula do scaffolder: ceil(px*25.4/96)+1, min 8.
    const mm = Math.max(8, Math.ceil(totalPx * 25.4 / 96.0) + 1);
    const floor = Number.isFinite(fallback) ? fallback : 8;
    // Nunca abaixo do marginTop emitido (QUADRO); pode subir até CLAUSULAS.
    return Math.max(floor, mm);
}

function parseCssPxLength(style, prop) {
    const re = new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*(-?[\\d.]+)px', 'i');
    const m = String(style || '').match(re);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return isNaN(n) ? null : n;
}

/**
 * Margem topo para uma faixa do chrome-page-plan: estima pelo header filtrado.
 */
function resolveMarginTopForChromeGroup(pdfIn, group) {
    const page = group && group.from != null ? group.from : 1;
    const fallback = resolveMarginTopForPage(pdfIn, page);
    if (page <= 1) return fallback;
    return estimateChromeBandMarginMm(group && group.headerHtml, fallback);
}

function stripChromeSuppressScripts(html) {
    return String(html || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

function quoteBareIdentifiersOutsideStrings(source) {
    let out = '';
    let i = 0;
    let inStr = null;
    const text = String(source || '');
    while (i < text.length) {
        const c = text[i];
        if (inStr) {
            out += c;
            if (c === '\\' && i + 1 < text.length) {
                out += text[++i];
            } else if (c === inStr) {
                inStr = null;
            }
            i++;
            continue;
        }
        if (c === '"' || c === "'") {
            inStr = c;
            out += c;
            i++;
            continue;
        }
        const rest = text.slice(i);
        const m = rest.match(/^([A-Za-z_][A-Za-z0-9_]*)/);
        if (m) {
            const id = m[1];
            if (id === 'page' || id === 'topage' || id === 'true' || id === 'false'
                || id === 'null' || id === 'undefined' || id === 'NaN') {
                out += id;
            } else {
                out += JSON.stringify(id);
            }
            i += id.length;
            continue;
        }
        out += c;
        i++;
    }
    return out;
}

function evaluateSuppressExpression(expr, page, topage) {
    let source = String(expr || '').trim();
    if (!source) return false;
    // Atributos HTML podem vir com entidades (&gt;= etc.).
    source = source
        .replace(/&gt;/gi, '>')
        .replace(/&lt;/gi, '<')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/g, "'");
    try {
        // Expressões geradas pelo transpiler: page/topage e literais numéricos.
        // eslint-disable-next-line no-new-func
        return !!(new Function('page', 'topage', 'return (' + source + ');')(page, topage));
    } catch (e) {
        // Templates antigos: @(model.content.Ind_SegComprador) emitia N sem aspas → ReferenceError
        // e o suppress nunca aplicava (VISTO sobrepostos). Tratar identificadores soltos como strings.
        try {
            const fixed = quoteBareIdentifiersOutsideStrings(source);
            // eslint-disable-next-line no-new-func
            return !!(new Function('page', 'topage', 'return (' + fixed + ');')(page, topage));
        } catch (e2) {
            return false;
        }
    }
}

function setDisplayNoneOnOpenTag(openTag) {
    const styleRe = /\sstyle\s*=\s*(["'])([\s\S]*?)\1/i;
    if (styleRe.test(openTag)) {
        return openTag.replace(styleRe, function (match, quote, existing) {
            let css = String(existing || '');
            if (/display\s*:/i.test(css)) {
                css = css.replace(/display\s*:\s*[^;]*;?/gi, 'display:none;');
            } else {
                css = css.replace(/\s*$/, '') + (css && css.slice(-1) !== ';' ? ';' : '') + 'display:none;';
            }
            return ' style=' + quote + css + quote;
        });
    }
    if (/\s\/\s*>$/.test(openTag) || /\/>$/.test(openTag)) {
        return openTag.replace(/\s*\/>$/, ' style="display:none;" />');
    }
    return openTag.replace(/>$/, ' style="display:none;">');
}

/**
 * Localiza a próxima tag de abertura HTML respeitando aspas em atributos.
 * Crítico: data-cr-suppress-if='page > 1' e data-crystal-object-suppress="PageNumber <> …"
 * contêm ">" — regex [^>]* partia a tag (Puppeteer overlap + suppress que não aplicava).
 */
function findNextHtmlOpenTag(html, fromIndex) {
    const s = String(html || '');
    let i = Math.max(0, fromIndex | 0);
    while (i < s.length) {
        const lt = s.indexOf('<', i);
        if (lt < 0) return null;
        if (s.startsWith('</', lt) || s.startsWith('<!--', lt) || s.startsWith('<!', lt)
            || s.startsWith('<?', lt)) {
            i = lt + 1;
            continue;
        }
        const tagMatch = s.slice(lt + 1).match(/^([A-Za-z][\w:-]*)/);
        if (!tagMatch) {
            i = lt + 1;
            continue;
        }
        const tagName = tagMatch[1];
        let j = lt + 1 + tagName.length;
        let inStr = null;
        while (j < s.length) {
            const c = s.charAt(j);
            if (inStr) {
                if (c === inStr) inStr = null;
                j++;
                continue;
            }
            if (c === '"' || c === "'") {
                inStr = c;
                j++;
                continue;
            }
            if (c === '>') {
                const attrs = s.slice(lt + 1 + tagName.length, j);
                const selfClosing = /\/\s*$/.test(attrs) || /\/\s*>$/.test(s.slice(lt, j + 1));
                return {
                    start: lt,
                    end: j + 1,
                    full: s.slice(lt, j + 1),
                    tagName: tagName,
                    attrs: attrs,
                    selfClosing: selfClosing
                };
            }
            j++;
        }
        return null;
    }
    return null;
}

function getHtmlAttribute(attrs, name) {
    const re = new RegExp('\\s' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*=\\s*(["\'])([\\s\\S]*?)\\1', 'i');
    const m = String(attrs || '').match(re);
    return m ? m[2] : null;
}

/**
 * Aplica data-cr-suppress-if para (page, topage): secções true → display:none
 * (ou remove o bloco inteiro se options.removeSuppressed).
 * Remove scripts (Puppeteer/Weasy não executam JS no chrome).
 */
function applySuppressForPage(html, page, topage, options) {
    const out = stripChromeSuppressScripts(html);
    const p = parseInt(page, 10);
    const t = parseInt(topage, 10);
    const pageN = isNaN(p) || p < 1 ? 1 : p;
    const topageN = isNaN(t) || t < 1 ? pageN : t;
    const removeSuppressed = !!(options && options.removeSuppressed);

    let result = '';
    let i = 0;
    while (i < out.length) {
        const tag = findNextHtmlOpenTag(out, i);
        if (!tag) {
            result += out.slice(i);
            break;
        }
        result += out.slice(i, tag.start);
        const expr = getHtmlAttribute(tag.attrs, 'data-cr-suppress-if');
        if (expr != null && evaluateSuppressExpression(expr, pageN, topageN)) {
            if (removeSuppressed && !tag.selfClosing) {
                const close = findMatchingCloseTag(out, tag);
                if (close) {
                    i = close.end;
                    continue;
                }
            }
            if (removeSuppressed && tag.selfClosing) {
                i = tag.end;
                continue;
            }
            result += setDisplayNoneOnOpenTag(tag.full);
        } else {
            result += tag.full;
        }
        i = tag.end;
    }
    return result;
}

/** Fecha a tag aberta em openTag (primeiro </tagName> com nesting simples). */
function findMatchingCloseTag(html, openTag) {
    const name = String(openTag.tagName || '').toLowerCase();
    if (!name) return null;
    let depth = 1;
    let i = openTag.end;
    while (i < html.length) {
        const next = findNextHtmlOpenTag(html, i);
        const closeRe = new RegExp('<\\/' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*>', 'i');
        const closeIdx = html.slice(i).search(closeRe);
        const closeAbs = closeIdx >= 0 ? i + closeIdx : -1;
        if (next && (closeAbs < 0 || next.start < closeAbs)) {
            if (String(next.tagName || '').toLowerCase() === name && !next.selfClosing) {
                depth++;
            }
            i = next.end;
            continue;
        }
        if (closeAbs < 0) return null;
        depth--;
        const end = closeAbs + html.slice(closeAbs).match(closeRe)[0].length;
        if (depth === 0) return { start: closeAbs, end: end };
        i = end;
    }
    return null;
}

/** Como applySuppressForPage, mas reinsere o fill de números de página para wkhtml. */
function applySuppressForPageWkhtml(html, page, topage) {
    return ensureWkhtmlPageNumberFill(applySuppressForPage(html, page, topage));
}

/**
 * Agrupa páginas consecutivas com o mesmo header/footer filtrado.
 * @returns {{ from: number, to: number, headerHtml: string, footerHtml: string }[]}
 */
function buildChromePagePlan(headerHtml, footerHtml, pageCount, options) {
    const n = Math.max(1, parseInt(pageCount, 10) || 1);
    const header = headerHtml || '';
    const footer = footerHtml || '';
    const wkhtml = options && options.wkhtml;
    const removeSuppressed = !!(options && options.removeSuppressed);
    const suppressOpts = removeSuppressed ? { removeSuppressed: true } : undefined;
    const apply = function (html, page, topage) {
        if (wkhtml) return applySuppressForPageWkhtml(html, page, topage);
        return applySuppressForPage(html, page, topage, suppressOpts);
    };
    const plan = [];
    for (let page = 1; page <= n; page++) {
        const h = chromeHtmlHasPerPageSuppress(header) ? apply(header, page, n) : (wkhtml ? ensureWkhtmlPageNumberFill(header) : header);
        const f = chromeHtmlHasPerPageSuppress(footer) ? apply(footer, page, n) : (wkhtml ? ensureWkhtmlPageNumberFill(footer) : footer);
        const key = h + '\u0000' + f;
        const last = plan.length ? plan[plan.length - 1] : null;
        if (last && last.key === key) {
            last.to = page;
        } else {
            plan.push({ from: page, to: page, headerHtml: h, footerHtml: f, key: key });
        }
    }
    for (let i = 0; i < plan.length; i++) {
        delete plan[i].key;
    }
    return plan;
}

/** Contagem heurística de páginas PDF (sem dependências). */
function countPdfPagesHeuristic(buffer) {
    const text = Buffer.isBuffer(buffer) ? buffer.toString('latin1') : String(buffer || '');
    let best = 0;
    const re = /\/Type\s*\/Pages\b[\s\S]{0,400}?\/Count\s+(\d+)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
        const c = parseInt(m[1], 10);
        if (!isNaN(c) && c > best) best = c;
    }
    if (best > 0) return best;
    const pages = text.match(/\/Type\s*\/Page\b/g);
    return pages && pages.length ? pages.length : 1;
}

function requirePdfLib() {
    const path = require('path');
    const fs = require('fs');
    const Module = require('module');
    const errors = [];

    function tryReq(label, fn) {
        try {
            const mod = fn();
            if (mod) return mod;
        } catch (e) {
            errors.push(label + ': ' + (e && e.message ? e.message : String(e)));
        }
        return null;
    }

    let mod = tryReq('default', function () { return require('pdf-lib'); });
    if (mod) return mod;

    // Engines vivem em RuntimeAssets/ ou pasta do relatório — o node_modules do Studio
    // (cwd) nao entra no resolve padrao. Tentar createRequire a partir de varios roots.
    const roots = [];
    function addRoot(r) {
        if (!r) return;
        const abs = path.resolve(r);
        if (roots.indexOf(abs) < 0) roots.push(abs);
    }
    addRoot(process.cwd());
    addRoot(path.join(process.cwd(), 'crystal-node-studio'));
    addRoot(path.join(__dirname, '..', 'crystal-node-studio'));
    addRoot(path.join(__dirname, '..', '..', 'crystal-node-studio'));
    if (process.env.CRYSTAL_NODE_STUDIO_ROOT) addRoot(process.env.CRYSTAL_NODE_STUDIO_ROOT);
    if (process.env.NODE_PATH) {
        String(process.env.NODE_PATH).split(path.delimiter).forEach(function (p) {
            if (!p) return;
            const abs = path.resolve(p);
            if (/node_modules$/i.test(abs)) addRoot(path.dirname(abs));
            else addRoot(abs);
        });
    }

    for (let i = 0; i < roots.length; i++) {
        const root = roots[i];
        const nm = path.join(root, 'node_modules', 'pdf-lib');
        if (!fs.existsSync(nm)) continue;
        mod = tryReq(root, function () {
            const req = Module.createRequire(path.join(root, 'package.json'));
            return req('pdf-lib');
        });
        if (mod) return mod;
        mod = tryReq(nm, function () { return require(nm); });
        if (mod) return mod;
    }

    const err = new Error(
        'pdf-lib e necessario para merge de PDF com data-cr-suppress-if / marginTopFirstPage '
        + '(Puppeteer, WeasyPrint e, neste modo, tambem wkhtmltopdf/devbox). '
        + 'No Crystal Node Studio: cd crystal-node-studio && npm install pdf-lib '
        + '(ou npm install para actualizar node_modules apos o package.json). '
        + 'Tentativas: ' + (errors.slice(0, 3).join(' | ') || 'nenhuma')
    );
    err.code = 'PDF_LIB_REQUIRED';
    throw err;
}

async function countPdfPages(buffer) {
    try {
        const { PDFDocument } = requirePdfLib();
        const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
        return Math.max(1, doc.getPageCount());
    } catch (e) {
        if (e && e.code === 'PDF_LIB_REQUIRED') {
            return countPdfPagesHeuristic(buffer);
        }
        return countPdfPagesHeuristic(buffer);
    }
}

async function mergePdfBuffers(buffers) {
    const list = (buffers || []).filter(function (b) {
        return b && (Buffer.isBuffer(b) ? b.length > 0 : String(b).length > 0);
    });
    if (list.length === 0) {
        throw new Error('mergePdfBuffers: nenhum buffer PDF.');
    }
    if (list.length === 1) return Buffer.from(list[0]);
    const { PDFDocument } = requirePdfLib();
    const out = await PDFDocument.create();
    for (let i = 0; i < list.length; i++) {
        const src = await PDFDocument.load(list[i], { ignoreEncryption: true });
        if (src.getPageCount() < 1) continue;
        const copied = await out.copyPages(src, src.getPageIndices());
        for (let p = 0; p < copied.length; p++) {
            out.addPage(copied[p]);
        }
    }
    if (out.getPageCount() < 1) {
        throw new Error('mergePdfBuffers: resultado sem páginas.');
    }
    return Buffer.from(await out.save());
}

/** Extrai páginas 1-based inclusive de um PDF. Devolve null se o intervalo não existir (evita PDF vazio no merge). */
async function extractPdfPageRange(buffer, fromPage, toPage) {
    const { PDFDocument } = requirePdfLib();
    const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const total = src.getPageCount();
    if (total < 1) return null;
    let from = Math.max(1, parseInt(fromPage, 10) || 1);
    if (from > total) return null;
    const to = Math.min(total, Math.max(from, parseInt(toPage, 10) || from));
    if (to < from) return null;
    const out = await PDFDocument.create();
    const indices = [];
    for (let i = from - 1; i < to; i++) indices.push(i);
    if (indices.length === 0) return null;
    const copied = await out.copyPages(src, indices);
    for (let p = 0; p < copied.length; p++) {
        out.addPage(copied[p]);
    }
    return Buffer.from(await out.save());
}

module.exports = {
    chromeHtmlHasPerPageSuppress,
    htmlHasPdfPageChromeMarkers,
    convertPdfChromeMarkers,
    ensureWkhtmlPageNumberFill,
    resolveMarginTopForPage,
    resolveMarginTopForChromeGroup,
    estimateChromeBandMarginMm,
    stripChromeSuppressScripts,
    evaluateSuppressExpression,
    findNextHtmlOpenTag,
    getHtmlAttribute,
    applySuppressForPage,
    applySuppressForPageWkhtml,
    buildChromePagePlan,
    countPdfPagesHeuristic,
    countPdfPages,
    mergePdfBuffers,
    extractPdfPageRange
};
