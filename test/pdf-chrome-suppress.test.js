'use strict';

const assert = require('assert');
const chrome = require('../packages/core/lib/pdf-chrome-suppress.js');

function section(expr, label) {
  return '<div class="section" data-cr-suppress-if="' + expr + '" style="min-height:20px;">' + label + '</div>';
}

const sampleHeader =
  section('page >= 3', 'A-quadro')
  + section('page != 3', 'B-clausulas')
  + section('page <= 3', 'C-cont')
  + '<script>(function(){ /* chrome */ })();</script>';

assert.strictEqual(chrome.chromeHtmlHasPerPageSuppress(sampleHeader), true);
assert.strictEqual(chrome.chromeHtmlHasPerPageSuppress('<div>no marker</div>'), false);

assert.strictEqual(chrome.evaluateSuppressExpression('page >= 3', 1, 5), false);
assert.strictEqual(chrome.evaluateSuppressExpression('page >= 3', 3, 5), true);
assert.strictEqual(chrome.evaluateSuppressExpression('page != 3', 3, 5), false);
assert.strictEqual(chrome.evaluateSuppressExpression('page != 3', 2, 5), true);
assert.strictEqual(chrome.evaluateSuppressExpression('page <= 3', 4, 5), false);
assert.strictEqual(chrome.evaluateSuppressExpression('page <= 3', 3, 5), true);

const p1 = chrome.applySuppressForPage(sampleHeader, 1, 5);
assert.ok(!/<script/i.test(p1), 'scripts stripped');
assert.ok(/A-quadro/.test(p1));
assert.ok(/display:\s*none/i.test(p1.match(/data-cr-suppress-if="page >= 3"[^>]*>/)[0]) === false
  || !/display:\s*none/i.test(p1.match(/<div[^>]*data-cr-suppress-if="page >= 3"[^>]*>/)[0]));
// page 1: A visible (page>=3 false), B visible (page!=3 true→suppress? wait: suppress-if means suppress WHEN true)
// data-cr-suppress-if="page != 3" → on page 1, page!=3 is true → SUPPRESS B
// Wait, Crystal: PageHeaderSection1 suppress when PageNumber <> N means hide when not on page N, show only on N.
// So on page 1, B should be suppressed (display:none).
// A: page >= 3 → false on p1 → not suppressed → visible
// C: page <= 3 → true on p1 → suppressed

const openA1 = p1.match(/<div[^>]*data-cr-suppress-if="page >= 3"[^>]*>/)[0];
const openB1 = p1.match(/<div[^>]*data-cr-suppress-if="page != 3"[^>]*>/)[0];
const openC1 = p1.match(/<div[^>]*data-cr-suppress-if="page <= 3"[^>]*>/)[0];
assert.ok(!/display:\s*none/i.test(openA1), 'A visible on page 1');
assert.ok(/display:\s*none/i.test(openB1), 'B hidden on page 1');
assert.ok(/display:\s*none/i.test(openC1), 'C hidden on page 1');

const p3 = chrome.applySuppressForPage(sampleHeader, 3, 5);
const openA3 = p3.match(/<div[^>]*data-cr-suppress-if="page >= 3"[^>]*>/)[0];
const openB3 = p3.match(/<div[^>]*data-cr-suppress-if="page != 3"[^>]*>/)[0];
const openC3 = p3.match(/<div[^>]*data-cr-suppress-if="page <= 3"[^>]*>/)[0];
assert.ok(/display:\s*none/i.test(openA3), 'A hidden on page 3');
assert.ok(!/display:\s*none/i.test(openB3), 'B visible on page 3');
assert.ok(/display:\s*none/i.test(openC3), 'C hidden on page 3');

const p4 = chrome.applySuppressForPage(sampleHeader, 4, 5);
const openA4 = p4.match(/<div[^>]*data-cr-suppress-if="page >= 3"[^>]*>/)[0];
const openB4 = p4.match(/<div[^>]*data-cr-suppress-if="page != 3"[^>]*>/)[0];
const openC4 = p4.match(/<div[^>]*data-cr-suppress-if="page <= 3"[^>]*>/)[0];
assert.ok(/display:\s*none/i.test(openA4), 'A hidden on page 4');
assert.ok(/display:\s*none/i.test(openB4), 'B hidden on page 4');
assert.ok(!/display:\s*none/i.test(openC4), 'C visible on page 4');

const plan = chrome.buildChromePagePlan(sampleHeader, '', 5);
assert.strictEqual(plan.length, 3, 'pages 1-2 same, 3 alone, 4-5 same');
assert.deepStrictEqual([plan[0].from, plan[0].to], [1, 2]);
assert.deepStrictEqual([plan[1].from, plan[1].to], [3, 3]);
assert.deepStrictEqual([plan[2].from, plan[2].to], [4, 5]);

assert.strictEqual(chrome.evaluateSuppressExpression('page > 1', 1, 5), false);
assert.strictEqual(chrome.evaluateSuppressExpression('page > 1', 2, 5), true);

const marked = '<span data-cr-pdf-chrome="page" id="page"></span>/<span data-cr-pdf-chrome="sitepages" id="sitepages"></span>';
const wk = chrome.convertPdfChromeMarkers(marked, 'wkhtmltopdf');
assert.ok(wk.indexOf('data-cr-pdf-chrome-fill') >= 0, 'wkhtml injects fill script');
assert.ok(wk.indexOf('[page]') < 0, 'wkhtml does not rely on [page] token');
assert.ok(chrome.convertPdfChromeMarkers(marked, 'puppeteer').indexOf('pageNumber') >= 0);
assert.strictEqual(chrome.resolveMarginTopForPage({ marginTop: 10, marginTopFirstPage: 35 }, 1), 35);
assert.strictEqual(chrome.resolveMarginTopForPage({ marginTop: 10, marginTopFirstPage: 35 }, 2), 10);

// Literais JSON (após Vash JSON.stringify) — Ind_SegComprador / VISTO no footer.
assert.strictEqual(chrome.evaluateSuppressExpression('"N" == "N" || page == topage', 1, 8), true);
assert.strictEqual(chrome.evaluateSuppressExpression('page == topage || "N" == "S"', 1, 8), false);
assert.strictEqual(chrome.evaluateSuppressExpression('page == topage || "N" != "S"', 1, 8), true);
assert.strictEqual(chrome.evaluateSuppressExpression('page == topage || "N" == "S"', 8, 8), true);

// Templates antigos: valor Crystal emitido sem aspas (N solto) — fallback quoteia identificadores.
assert.strictEqual(chrome.evaluateSuppressExpression('N == "N" || page == topage', 1, 8), true);
assert.strictEqual(chrome.evaluateSuppressExpression('page == topage || N == "S"', 1, 8), false);
assert.strictEqual(chrome.evaluateSuppressExpression('(N == "S" && page != 5) || (N == "N" && page != 4)', 1, 8), true);
assert.strictEqual(chrome.evaluateSuppressExpression('(N == "S" && page != 5) || (N == "N" && page != 4)', 4, 8), false);

// Atributo com aspas simples + literais JSON (contrato do scaffolder após Vash).
const multaSingle =
  '<div class="obj" data-cr-suppress-if=\'("N" == "S" && page != 5) || ("N" == "N" && page != 4)\'>multa</div>';
const multaP1 = chrome.applySuppressForPage(multaSingle, 1, 8);
assert.ok(/display:\s*none/i.test(multaP1.match(/<div[^>]*>/)[0]), 'multa hidden on page 1');
const multaP4 = chrome.applySuppressForPage(multaSingle, 4, 8);
assert.ok(!/display:\s*none/i.test(multaP4.match(/<div[^>]*>/)[0]), 'multa visible on page 4');

const coverSingle =
  '<div class="obj" data-cr-suppress-if=\'page != 1\'><!-- Text60 --></div>';
const coverP1 = chrome.applySuppressForPage(coverSingle, 1, 8);
assert.ok(!/display:\s*none/i.test(coverP1.match(/<div[^>]*>/)[0]), 'Text60 cover visible on page 1');
const coverP2 = chrome.applySuppressForPage(coverSingle, 2, 8);
assert.ok(/display:\s*none/i.test(coverP2.match(/<div[^>]*>/)[0]), 'Text60 cover hidden on page 2');

// Tag com ">" em atributo anterior (data-crystal-object-suppress PageNumber <>) —
// o match antigo com [^>]* falhava e a placa/multa nunca recebia display:none.
const text60Crystal =
  '<div class="obj cr-fmt-1" data-crystal-object-suppress="PageNumber <> {Dto.NumeroPaginaEscondeVisto}" '
  + 'data-cr-suppress-if=\'page != 1\' style="left:2px;top:44px;"><!-- Text60 --></div>';
const t60p2 = chrome.applySuppressForPage(text60Crystal, 2, 8);
assert.ok(/display:\s*none/i.test(t60p2), 'Text60 with <> in prior attr suppressed on page 2');

const multaCrystal =
  '<div class="obj" data-crystal-object-suppress="(Ind = \'S\' AND PageNumber <> 5) OR (Ind = \'N\' AND PageNumber <> 4)" '
  + 'data-cr-suppress-if=\'("N" == "S" && page != 5) || ("N" == "N" && page != 4)\'>multa</div>';
const multaCryP1 = chrome.applySuppressForPage(multaCrystal, 1, 8);
assert.ok(/display:\s*none/i.test(multaCryP1), 'multa with <> in crystal attr hidden on page 1');

// findNextHtmlOpenTag respeita aspas (page > 1).
const openGt = chrome.findNextHtmlOpenTag(
  "<div class=\"section\" data-cr-suppress-if='page > 1' style=\"height:106px;\"></div>",
  0
);
assert.ok(openGt, 'findNextHtmlOpenTag finds tag');
assert.ok(/height:106px/.test(openGt.full), 'open tag keeps height after > in attr');
assert.strictEqual(chrome.getHtmlAttribute(openGt.attrs, 'data-cr-suppress-if'), 'page > 1');

console.log('pdf-chrome-suppress.test.js: ok');
