/**
 * Commercial request parser for CrystalNode reports.
 *
 * Preferred payload:
 * {
 *   "content": { ... },
 *   "dataSources": { "Itens": [ ... ] },
 *   "subReports": { "Itens": "Itens" },
 *   "parameters": { ... },
 *   "options": { ... }
 * }
 */
function isPlainRecord(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v);
}

function mimeForImageExt(ext) {
    switch (String(ext || '').toLowerCase()) {
        case '.png': return 'image/png';
        case '.jpg':
        case '.jpeg': return 'image/jpeg';
        case '.gif': return 'image/gif';
        case '.bmp': return 'image/bmp';
        case '.svg': return 'image/svg+xml';
        case '.webp': return 'image/webp';
        case '.tif':
        case '.tiff': return 'image/tiff';
        default: return 'application/octet-stream';
    }
}

function loadImagesFromDisk(reportDir, fs, path) {
    const out = {};
    const imgDir = path.join(reportDir, 'images');
    if (!fs.existsSync(imgDir)) return out;
    let names;
    try {
        names = fs.readdirSync(imgDir);
    } catch (e) {
        return out;
    }
    for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const full = path.join(imgDir, name);
        try {
            const st = fs.statSync(full);
            if (!st.isFile() || st.size <= 0) continue;
            const rel = 'images/' + name;
            const buf = fs.readFileSync(full);
            out[rel] = 'data:' + mimeForImageExt(path.extname(name)) + ';base64,' + buf.toString('base64');
        } catch (e) {
            /* ignore unreadable files */
        }
    }
    return out;
}

function datasourceEntryKey(ds) {
    if (!ds) return null;
    if (ds.key != null && String(ds.key) !== '') return String(ds.key);
    if (ds.name != null && String(ds.name) !== '') return String(ds.name);
    return null;
}

function rowsFromDatasource(ds) {
    if (!ds) return [];
    return Array.isArray(ds.rows) ? ds.rows : (Array.isArray(ds.data) ? ds.data : []);
}

function normalizeDataSources(input) {
    const out = {};
    if (Array.isArray(input)) {
        for (let i = 0; i < input.length; i++) {
            const key = datasourceEntryKey(input[i]);
            if (key) out[key] = rowsFromDatasource(input[i]);
        }
        return out;
    }
    if (isPlainRecord(input)) {
        const keys = Object.keys(input);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            out[key] = Array.isArray(input[key]) ? input[key] : [];
        }
    }
    return out;
}

function normalizeSubReports(input, dataSources) {
    if (!isPlainRecord(input)) return Object.assign({}, dataSources);
    const out = {};
    const keys = Object.keys(input);
    for (let i = 0; i < keys.length; i++) {
        const slot = keys[i];
        const value = input[slot];
        if (typeof value === 'string') {
            out[slot] = Array.isArray(dataSources[value]) ? dataSources[value] : [];
        } else {
            out[slot] = Array.isArray(value) ? value : [];
        }
    }
    return out;
}

function createImagesAccessor(imageMap) {
    const map = isPlainRecord(imageMap) ? imageMap : {};
    const fn = function (name) {
        const key = String(name == null ? '' : name);
        return map[key] || key;
    };
    fn.map = map;
    return fn;
}

function buildContent(body) {
    if (isPlainRecord(body && body.content)) return Object.assign({}, body.content);
    const reserved = {
        content: true,
        dataSources: true,
        datasources: true,
        subReports: true,
        parameters: true,
        options: true,
        images: true
    };
    const out = {};
    if (!isPlainRecord(body)) return out;
    const keys = Object.keys(body);
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (!reserved[key]) out[key] = body[key];
    }
    return out;
}

function assertCommercialRequestBody(body) {
    const errors = [];
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
        errors.push('Body deve ser um objeto JSON.');
    }
    return { ok: errors.length === 0, errors: errors };
}

function applyAdditionalProperties(model, additionalProperties, req, content) {
    let extra = additionalProperties;
    if (typeof extra === 'function') extra = extra(req, content);
    if (extra == null) return model;
    if (!isPlainRecord(extra)) throw new Error('additionalProperties deve ser um objeto simples.');
    const reserved = { qs: true, content: true, dataSources: true, subReports: true, parameters: true, options: true, images: true, json: true };
    const keys = Object.keys(extra);
    for (let i = 0; i < keys.length; i++) {
        if (reserved[keys[i]]) throw new Error('additionalProperties nao pode sobrescrever a propriedade reservada "' + keys[i] + '".');
        model[keys[i]] = extra[keys[i]];
    }
    return model;
}

function buildReportModel(req, reportDir, crystalFunctionsRuntime, options) {
    const fs = require('fs');
    const path = require('path');
    const opts = isPlainRecord(options) ? options : {};
    const body = (req && req.body) || {};
    if (!reportDir) throw new Error('buildReportModel: reportDir e obrigatorio.');
    if (opts.assertBody) {
        const check = assertCommercialRequestBody(body);
        if (!check.ok) {
            const err = new Error('CrystalNode request body invalido: ' + check.errors.join(' | '));
            err.statusCode = 400;
            err.details = check.errors;
            throw err;
        }
    }
    const content = buildContent(body);
    const dataSources = normalizeDataSources(body.dataSources || body.datasources);
    const subReports = normalizeSubReports(body.subReports, dataSources);
    const apiImages = isPlainRecord(body.images) ? body.images : {};
    const imageMap = Object.assign({}, loadImagesFromDisk(reportDir, fs, path), apiImages);
    const model = {
        qs: (req && req.query) || {},
        content: content,
        dataSources: dataSources,
        subReports: subReports,
        parameters: isPlainRecord(body.parameters) ? body.parameters : {},
        options: isPlainRecord(body.options) ? body.options : {},
        json: true
    };
    model.images = createImagesAccessor(imageMap);
    applyAdditionalProperties(model, opts.additionalProperties, req, content);
    if (!crystalFunctionsRuntime || typeof crystalFunctionsRuntime.createRuntime !== 'function') {
        throw new Error('crystalFunctionsRuntime.createRuntime e obrigatorio.');
    }
    model.__crTemplateRuntime = crystalFunctionsRuntime.createRuntime(model);
    model.crystalFunctions = model.__crTemplateRuntime;
    return model;
}

function parseReportRequest(req, reportDir, crystalFunctionsRuntime, options) {
    return buildReportModel(req, reportDir, crystalFunctionsRuntime, options);
}

module.exports = {
    buildReportModel,
    parseReportRequest,
    assertCommercialRequestBody,
    normalizeDataSources,
    normalizeSubReports,
    createImagesAccessor
};
