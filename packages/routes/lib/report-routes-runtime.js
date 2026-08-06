/**
 * Descoberta e montagem de rotas a partir de pastas cujo nome termina com "Report".
 *
 * Exemplo de árvore:
 *   reports/
 *     lotes/dicon/termo/cienciaReport/controller.js
 *     financeiro/extratoReport/controller.js
 *
 * Rotas geradas (sufixo "Report" removido do segmento da pasta):
 *   /lotes/dicon/termo/ciencia  -> cienciaReport/controller.js
 *   /financeiro/extrato         -> extratoReport/controller.js
 *
 * Uso com Express:
 *   const { mountReportRoutes } = require('@crystal-node/routes');
 *   // ou: require('@crystal-node/runtime')
 *   mountReportRoutes(app, { rootDir: path.join(__dirname, 'reports') });
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_SUFFIX = 'Report';
const DEFAULT_CONTROLLER_FILE = 'controller.js';

function isPlainObject(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v);
}

function normalizeOptions(options) {
  const opts = isPlainObject(options) ? options : {};
  const suffix = opts.suffix != null ? String(opts.suffix) : DEFAULT_SUFFIX;
  const controllerFile = opts.controllerFile != null
    ? String(opts.controllerFile)
    : DEFAULT_CONTROLLER_FILE;
  let basePath = opts.basePath != null ? String(opts.basePath) : '/';
  if (!basePath.startsWith('/')) basePath = '/' + basePath;
  basePath = basePath.replace(/\/+$/, '') || '';

  const methodsRaw = opts.methods != null
    ? opts.methods
    : (opts.method != null ? opts.method : 'post');
  const methods = (Array.isArray(methodsRaw) ? methodsRaw : [methodsRaw])
    .map(function (m) { return String(m || '').toLowerCase(); })
    .filter(Boolean);

  return {
    rootDir: opts.rootDir != null ? String(opts.rootDir) : null,
    suffix: suffix,
    controllerFile: controllerFile,
    basePath: basePath,
    methods: methods.length ? methods : ['post'],
    requireController: opts.requireController !== false,
    stripReportFromAllSegments: !!opts.stripReportFromAllSegments,
    ignore: Array.isArray(opts.ignore) ? opts.ignore : ['node_modules', '.git', 'puppeteer-debug'],
    onConflict: typeof opts.onConflict === 'function' ? opts.onConflict : null,
    loadController: typeof opts.loadController === 'function' ? opts.loadController : null
  };
}

function isReportFolderName(name, suffix) {
  return typeof name === 'string'
    && suffix
    && name.length > suffix.length
    && name.endsWith(suffix);
}

/**
 * Remove o sufixo Report do nome da pasta (ex.: cienciaReport -> ciencia).
 */
function stripReportSuffix(name, suffix) {
  const s = suffix != null ? String(suffix) : DEFAULT_SUFFIX;
  if (isReportFolderName(name, s)) {
    return name.slice(0, -s.length);
  }
  return name;
}

function shouldIgnoreDir(name, ignore) {
  if (!name || name.charAt(0) === '.') return true;
  for (let i = 0; i < ignore.length; i++) {
    if (name === ignore[i]) return true;
  }
  return false;
}

/**
 * Converte caminho relativo da pasta do relatório em rota HTTP.
 * Apenas o segmento da pasta *Report (folha) tem o sufixo removido,
 * a menos que stripReportFromAllSegments=true.
 */
function toRoutePath(relativeDir, options) {
  const opts = normalizeOptions(options || {});
  const parts = String(relativeDir || '')
    .split(/[/\\]+/)
    .filter(Boolean);

  if (!parts.length) {
    return opts.basePath || '/';
  }

  const segments = parts.map(function (part, idx) {
    const isLeaf = idx === parts.length - 1;
    if (isLeaf || opts.stripReportFromAllSegments) {
      return stripReportSuffix(part, opts.suffix);
    }
    return part;
  }).filter(function (seg) {
    return seg != null && String(seg).length > 0;
  });

  const joined = segments.join('/');
  if (!joined) return opts.basePath || '/';
  const full = (opts.basePath + '/' + joined).replace(/\/{2,}/g, '/');
  return full || '/';
}

function walkReportFolders(absRoot, relDir, opts, out) {
  const absDir = relDir ? path.join(absRoot, relDir) : absRoot;
  let entries;
  try {
    entries = fs.readdirSync(absDir, { withFileTypes: true });
  } catch (e) {
    return;
  }

  for (let i = 0; i < entries.length; i++) {
    const ent = entries[i];
    if (!ent.isDirectory()) continue;
    if (shouldIgnoreDir(ent.name, opts.ignore)) continue;

    const childRel = relDir ? path.join(relDir, ent.name) : ent.name;
    const childAbs = path.join(absRoot, childRel);
    const isReport = isReportFolderName(ent.name, opts.suffix);

    if (isReport) {
      const controllerPath = path.join(childAbs, opts.controllerFile);
      const hasController = fs.existsSync(controllerPath) && fs.statSync(controllerPath).isFile();
      if (opts.requireController && !hasController) {
        // Continua descendo: pode haver *Report aninhado raro.
      } else {
        out.push({
          folderName: ent.name,
          absolutePath: childAbs,
          relativePath: childRel.replace(/\\/g, '/'),
          route: toRoutePath(childRel, opts),
          controllerPath: hasController ? controllerPath : null,
          hasController: hasController
        });
      }
    }

    // Sempre desce: permite lotes/.../cienciaReport e também Report dentro de Report.
    walkReportFolders(absRoot, childRel, opts, out);
  }
}

/**
 * Lista pastas *Report sob rootDir e monta metadados de rota.
 *
 * @param {string} rootDir pasta raiz a varrer (ex.: src/core)
 * @param {object} [options]
 * @param {string} [options.suffix='Report']
 * @param {string} [options.controllerFile='controller.js']
 * @param {string} [options.basePath='/'] prefixo da rota
 * @param {boolean} [options.requireController=true]
 * @param {boolean} [options.stripReportFromAllSegments=false]
 * @param {string[]} [options.ignore]
 * @returns {Array<{folderName:string, absolutePath:string, relativePath:string, route:string, controllerPath:string|null, hasController:boolean}>}
 */
function discoverReportRoutes(rootDir, options) {
  const opts = normalizeOptions(Object.assign({}, options, { rootDir: rootDir }));
  if (!opts.rootDir) {
    throw new Error('discoverReportRoutes: rootDir e obrigatorio.');
  }
  const absRoot = path.resolve(opts.rootDir);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    throw new Error('discoverReportRoutes: rootDir nao existe ou nao e pasta: ' + absRoot);
  }

  const found = [];
  walkReportFolders(absRoot, '', opts, found);

  // Ordena por rota para montagem previsivel.
  found.sort(function (a, b) {
    return a.route.localeCompare(b.route);
  });

  // Detecta conflitos de rota.
  const byRoute = Object.create(null);
  for (let i = 0; i < found.length; i++) {
    const item = found[i];
    if (!byRoute[item.route]) {
      byRoute[item.route] = item;
      continue;
    }
    const prev = byRoute[item.route];
    if (opts.onConflict) {
      opts.onConflict(item.route, prev, item);
    } else {
      throw new Error(
        'discoverReportRoutes: rota duplicada "' + item.route + '" em "' +
        prev.relativePath + '" e "' + item.relativePath + '".'
      );
    }
  }

  return found;
}

function defaultLoadController(controllerPath) {
  // Resolve absoluto para o cache do require ficar estavel.
  return require(path.resolve(controllerPath));
}

function bindHandler(appOrRouter, method, route, handler) {
  const m = String(method || '').toLowerCase();
  if (typeof appOrRouter[m] !== 'function') {
    throw new Error(
      'mountReportRoutes: o alvo nao expoe .' + m +
      '(route, handler). Use um app/router Express (ou compativel).'
    );
  }
  appOrRouter[m](route, handler);
}

/**
 * Descobre pastas *Report e registra as rotas no app/router Express.
 *
 * @param {object} appOrRouter Express app ou Router
 * @param {object} options
 * @param {string} options.rootDir
 * @param {string|string[]} [options.method='post'] ou options.methods
 * @param {string} [options.basePath='/']
 * @param {function} [options.loadController] override do require(controller)
 * @returns {Array} lista descoberta (mesmo formato de discoverReportRoutes)
 */
function mountReportRoutes(appOrRouter, options) {
  if (!appOrRouter || typeof appOrRouter !== 'object') {
    throw new Error('mountReportRoutes: appOrRouter e obrigatorio.');
  }
  const opts = normalizeOptions(options);
  if (!opts.rootDir) {
    throw new Error('mountReportRoutes: options.rootDir e obrigatorio.');
  }

  const routes = discoverReportRoutes(opts.rootDir, opts);
  const load = opts.loadController || defaultLoadController;

  for (let i = 0; i < routes.length; i++) {
    const item = routes[i];
    if (!item.hasController || !item.controllerPath) {
      continue;
    }
    const handler = load(item.controllerPath);
    if (typeof handler !== 'function') {
      throw new Error(
        'mountReportRoutes: controller deve exportar uma funcao: ' + item.controllerPath
      );
    }
    for (let mi = 0; mi < opts.methods.length; mi++) {
      bindHandler(appOrRouter, opts.methods[mi], item.route, handler);
    }
  }

  return routes;
}

/**
 * Cria um Express.Router ja com as rotas *Report montadas.
 * Requer o pacote `express` instalado na aplicacao hospedeira.
 *
 * @param {object} options mesmas opcoes de mountReportRoutes
 * @returns {import('express').Router}
 */
function createReportRouter(options) {
  let express;
  try {
    express = require('express');
  } catch (e) {
    throw new Error(
      'createReportRouter: instale express na sua aplicacao ' +
      '(https://www.npmjs.com/package/express).'
    );
  }
  const router = express.Router();
  mountReportRoutes(router, options);
  return router;
}

module.exports = {
  DEFAULT_SUFFIX: DEFAULT_SUFFIX,
  DEFAULT_CONTROLLER_FILE: DEFAULT_CONTROLLER_FILE,
  isReportFolderName: isReportFolderName,
  stripReportSuffix: stripReportSuffix,
  toRoutePath: toRoutePath,
  discoverReportRoutes: discoverReportRoutes,
  mountReportRoutes: mountReportRoutes,
  createReportRouter: createReportRouter
};
