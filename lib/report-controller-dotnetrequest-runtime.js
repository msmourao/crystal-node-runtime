/**
 * Request parser for report controllers.
 *
 * This runtime turns an Express req into the model consumed by report.html,
 * report_header.html and report_footer.html. Rendering is delegated to a report
 * engine such as report-engine-wkhtmltopdf.js or report-engine-puppeteer.js.
 */
function mimeForCrystalImageExt(ext) {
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

function loadCrystalImagesFromDisk(reportDir, fs, path) {
    const out = {};
    const imgDir = path.join(reportDir, 'images');
    if (!fs.existsSync(imgDir)) {
        return out;
    }
    let names;
    try {
        names = fs.readdirSync(imgDir);
    } catch (e) {
        return out;
    }
    for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const full = path.join(imgDir, name);
        let st;
        try {
            st = fs.statSync(full);
        } catch (e) {
            continue;
        }
        if (!st.isFile() || st.size <= 0) {
            continue;
        }
        const rel = 'images/' + name;
        try {
            const buf = fs.readFileSync(full);
            const mime = mimeForCrystalImageExt(path.extname(name));
            out[rel] = 'data:' + mime + ';base64,' + buf.toString('base64');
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

function isPlainRecord(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v);
}

function collectDatasourceList(body, modelBag) {
    if (Array.isArray(body && body.datasources)) return body.datasources;
    if (Array.isArray(modelBag && modelBag.datasources)) return modelBag.datasources;
    return [];
}

/**
 * Validates the minimum POST body contract.
 * @param {object} body
 * @param {{ requireDatasources?: boolean, requiredKeys?: string[] }} [options]
 * @returns {{ ok: boolean, errors: string[] }}
 */
function assertCrystalRequestBody(body, options) {
    const opts = isPlainRecord(options) ? options : {};
    const errors = [];
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
        errors.push('Body deve ser um objeto JSON.');
        return { ok: false, errors: errors };
    }
    const modelBag = isPlainRecord(body.model) ? body.model : null;
    const list = collectDatasourceList(body, modelBag);
    if (opts.requireDatasources && list.length === 0) {
        errors.push('Esperado body.datasources (array) com pelo menos uma entrada.');
    }
    for (let i = 0; i < list.length; i++) {
        const ds = list[i];
        if (!ds || typeof ds !== 'object') {
            errors.push('datasources[' + i + '] invalido.');
            continue;
        }
        const key = datasourceEntryKey(ds);
        if (!key) {
            errors.push('datasources[' + i + '] sem key/name.');
        }
        if (!Array.isArray(ds.rows) && !Array.isArray(ds.data)) {
            errors.push('datasources[' + i + '] (' + (key || '?') + ') sem rows/data (array).');
        }
    }
    const required = Array.isArray(opts.requiredKeys) ? opts.requiredKeys : [];
    if (required.length > 0) {
        const present = {};
        for (let i = 0; i < list.length; i++) {
            const k = datasourceEntryKey(list[i]);
            if (k) present[String(k).toLowerCase()] = true;
        }
        for (let r = 0; r < required.length; r++) {
            const want = String(required[r] || '');
            if (!want) continue;
            if (!present[want.toLowerCase()]) {
                errors.push('Falta datasources[].key="' + want + '".');
            }
        }
    }
    return { ok: errors.length === 0, errors: errors };
}

/** Index datasources into content._crystalSubreports plus a positional index. */
function attachDatasourcesToContent(out, dsList) {
    if (!isPlainRecord(out)) return out;
    if (!out._crystalSubreports || typeof out._crystalSubreports !== 'object' || Array.isArray(out._crystalSubreports)) {
        out._crystalSubreports = {};
    }
    if (!Array.isArray(out._crystalSubreportsByIndex)) {
        out._crystalSubreportsByIndex = [];
    }
    const list = Array.isArray(dsList) ? dsList : [];
    for (let i = 0; i < list.length; i++) {
        const ds = list[i];
        if (!ds) continue;
        const rows = rowsFromDatasource(ds);
        const key = datasourceEntryKey(ds) || ('Table' + i);
        out._crystalSubreportsByIndex[i] = rows;
        if (!Array.isArray(out._crystalSubreports[key])) {
            out._crystalSubreports[key] = rows;
        }
        const first = rows.length > 0 && isPlainRecord(rows[0]) ? rows[0] : null;
        if (!first) continue;
        const keys = Object.keys(first);
        for (let k = 0; k < keys.length; k++) {
            const prop = keys[k];
            if (out[prop] === undefined) {
                out[prop] = first[prop];
            }
        }
    }
    return out;
}

/** @param {object} content @param {string|number} keyOrIndex */
function getDatasourceRows(content, keyOrIndex) {
    if (!isPlainRecord(content)) return [];
    if (typeof keyOrIndex === 'number' && Array.isArray(content._crystalSubreportsByIndex)) {
        const byIdx = content._crystalSubreportsByIndex[keyOrIndex];
        return Array.isArray(byIdx) ? byIdx : [];
    }
    const want = String(keyOrIndex == null ? '' : keyOrIndex);
    if (!want) return [];
    const map = content._crystalSubreports || {};
    if (Array.isArray(map[want])) return map[want];
    const lower = want.toLowerCase();
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i++) {
        if (String(keys[i]).toLowerCase() === lower && Array.isArray(map[keys[i]])) {
            return map[keys[i]];
        }
    }
    return [];
}

/** First datasource row, or an empty object. */
function getDatasourceRow(content, keyOrIndex) {
    const rows = getDatasourceRows(content, keyOrIndex);
    return rows.length > 0 && isPlainRecord(rows[0]) ? rows[0] : {};
}

function listDatasourceKeys(content) {
    if (!isPlainRecord(content) || !isPlainRecord(content._crystalSubreports)) return [];
    return Object.keys(content._crystalSubreports);
}

/**
 * @param {object} body
 * @param {string[]} [subreportTplKeys] legacy optional slots to materialize empty
 * @param {string[]} [subreportDsKeys] legacy array parallel to tplKeys
 * @param {Record<string,string>} [subreportDatasourceKeys] slot -> datasource key aliases
 */
function buildContentFromRequestBody(body, subreportTplKeys, subreportDsKeys, subreportDatasourceKeys) {
    if (!Array.isArray(subreportTplKeys)) subreportTplKeys = [];
    if (!Array.isArray(subreportDsKeys)) subreportDsKeys = [];
    if (!isPlainRecord(subreportDatasourceKeys)) subreportDatasourceKeys = {};
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
        return body == null ? {} : body;
    }
    const modelBag = isPlainRecord(body.model) ? body.model : null;
    const contentBag = isPlainRecord(body.content) ? body.content : null;
    const out = {};
    Object.assign(out, body);
    delete out.model;
    delete out.content;
    delete out.datasources;
    delete out.dataSources;
    if (modelBag) Object.assign(out, modelBag);
    if (contentBag) Object.assign(out, contentBag);
    delete out.datasources;
    delete out.dataSources;
    const dsBag = collectDatasourceList(body, modelBag);
    attachDatasourcesToContent(out, dsBag);
    if (subreportTplKeys.length > 0) {
        for (let j = 0; j < subreportTplKeys.length; j++) {
            const slot = String(subreportTplKeys[j] || '');
            if (!slot) continue;
            const dsKey = j < subreportDsKeys.length && subreportDsKeys[j] ? String(subreportDsKeys[j]) : slot;
            if (dsKey !== slot && subreportDatasourceKeys[slot] == null) subreportDatasourceKeys[slot] = dsKey;
        }
    }
    applySubreportDatasourceAliases(out, dsBag, subreportDatasourceKeys);
    if (!out._crystalSubreports || typeof out._crystalSubreports !== 'object' || Array.isArray(out._crystalSubreports)) {
        out._crystalSubreports = {};
    }
    const ensureSlots = Object.keys(subreportDatasourceKeys);
    for (let j = 0; j < subreportTplKeys.length; j++) {
        const slot = String(subreportTplKeys[j] || '');
        if (slot && ensureSlots.indexOf(slot) < 0) ensureSlots.push(slot);
    }
    for (let j = 0; j < ensureSlots.length; j++) {
        const slot = ensureSlots[j];
        if (!Array.isArray(out._crystalSubreports[slot])) out._crystalSubreports[slot] = [];
    }
    return out;
}

function applySubreportDatasourceAliases(out, dsList, aliasMap) {
    if (!isPlainRecord(out) || !isPlainRecord(aliasMap)) return;
    const slots = Object.keys(aliasMap);
    if (slots.length === 0) return;
    const byLower = {};
    const list = Array.isArray(dsList) ? dsList : [];
    for (let i = 0; i < list.length; i++) {
        const k = datasourceEntryKey(list[i]);
        if (!k) continue;
        byLower[String(k).toLowerCase()] = rowsFromDatasource(list[i]);
    }
    if (!out._crystalSubreports || typeof out._crystalSubreports !== 'object' || Array.isArray(out._crystalSubreports)) {
        out._crystalSubreports = {};
    }
    const sub = out._crystalSubreports;
    for (let j = 0; j < slots.length; j++) {
        const slot = slots[j];
        if (Array.isArray(sub[slot]) && sub[slot].length > 0) continue;
        const want = aliasMap[slot];
        const rows = want != null ? byLower[String(want).toLowerCase()] : undefined;
        if (rows !== undefined) sub[slot] = rows;
    }
}

function mergeCrystalImagesIntoContent(content, reportDir, fs, path) {
    const fromDisk = loadCrystalImagesFromDisk(reportDir, fs, path);
    const apiImg = content._crystalImages != null && typeof content._crystalImages === 'object' && !Array.isArray(content._crystalImages)
        ? content._crystalImages : {};
    content._crystalImages = Object.assign({}, fromDisk, apiImg);
    return content;
}

function buildDataSourcesMap(body) {
    const modelBag = isPlainRecord(body && body.model) ? body.model : null;
    const dsList = collectDatasourceList(body, modelBag);
    const out = {};
    const list = Array.isArray(dsList) ? dsList : [];
    for (let i = 0; i < list.length; i++) {
        const key = datasourceEntryKey(list[i]);
        if (!key) continue;
        out[key] = rowsFromDatasource(list[i]);
    }
    return out;
}

function buildImagesMap(content, reportDir, fs, path) {
    const fromDisk = loadCrystalImagesFromDisk(reportDir, fs, path);
    const apiImg = content._crystalImages != null && typeof content._crystalImages === 'object' && !Array.isArray(content._crystalImages)
        ? content._crystalImages : {};
    return Object.assign({}, fromDisk, apiImg);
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

function normalizeAdditionalProperties(additionalProperties, req, content) {
    if (typeof additionalProperties === 'function') {
        additionalProperties = additionalProperties(req, content);
    }
    if (additionalProperties == null) return {};
    if (!isPlainRecord(additionalProperties)) {
        throw new Error('additionalProperties deve ser um objeto simples.');
    }
    return additionalProperties;
}

function applyAdditionalProperties(model, additionalProperties, req, content) {
    const extra = normalizeAdditionalProperties(additionalProperties, req, content);
    const keys = Object.keys(extra);
    const reserved = {
        qs: true,
        content: true,
        json: true,
        images: true,
        dataSources: true,
        subReports: true,
        __crTemplateRuntime: true,
        crystalFunctions: true
    };
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (reserved[key]) {
            throw new Error('additionalProperties nao pode sobrescrever a propriedade reservada "' + key + '".');
        }
        model[key] = extra[key];
    }
    return model;
}

/**
 * Builds the Vash model expected by the report from an Express request.
 *
 * @param {object} req Express request
 * @param {string} reportDir report folder (__dirname)
 * @param {object} crystalFunctionsRuntime module with createRuntime(model)
 * @param {object} [options]
 * @param {Record<string, any>|Function} [options.additionalProperties]
 *        Extra top-level model properties, for example lists loaded by the controller.
 * @param {Record<string,string>} [options.subreportDatasourceKeys] slot -> API datasource key aliases
 * @param {boolean} [options.assertBody] if true, throws Error when body is invalid
 * @param {boolean} [options.requireDatasources] if true, body must include datasources
 * @param {string[]} [options.requiredDatasourceKeys] required datasources[].key values
 */
function buildReportModel(req, reportDir, crystalFunctionsRuntime, options) {
    const path = require('path');
    const fs = require('fs');
    const opts = isPlainRecord(options) ? options : {};
    if (!reportDir) throw new Error('buildReportModel: reportDir e obrigatorio.');
    if (opts.assertBody) {
        const check = assertCrystalRequestBody(req && req.body, {
            requireDatasources: !!opts.requireDatasources,
            requiredKeys: opts.requiredDatasourceKeys
        });
        if (!check.ok) {
            const err = new Error('Crystal request body invalido: ' + check.errors.join(' | '));
            err.statusCode = 400;
            err.details = check.errors;
            throw err;
        }
    }
    const aliasMap = isPlainRecord(opts.subreportDatasourceKeys) ? opts.subreportDatasourceKeys : {};
    const content = buildContentFromRequestBody(req && req.body, null, null, aliasMap);
    const dataSources = buildDataSourcesMap(req && req.body);
    const subReports = Object.assign({}, isPlainRecord(content._crystalSubreports) ? content._crystalSubreports : {});
    const imageMap = buildImagesMap(content, reportDir, fs, path);
    delete content._crystalSubreports;
    delete content._crystalSubreportsByIndex;
    delete content._crystalImages;
    const model = {
        qs: (req && req.query) || {},
        content: content,
        dataSources: dataSources,
        subReports: subReports,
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

function buildCrystalReportModel(req, reportDir, crystalFunctionsRuntime, options) {
    return buildReportModel(req, reportDir, crystalFunctionsRuntime, options);
}

module.exports = {
    mimeForCrystalImageExt,
    loadCrystalImagesFromDisk,
    buildContentFromRequestBody,
    attachDatasourcesToContent,
    getDatasourceRows,
    getDatasourceRow,
    listDatasourceKeys,
    rowsFromDatasource,
    datasourceEntryKey,
    assertCrystalRequestBody,
    mergeCrystalImagesIntoContent,
    buildDataSourcesMap,
    buildImagesMap,
    createImagesAccessor,
    parseReportRequest,
    buildReportModel,
    buildCrystalReportModel
};
