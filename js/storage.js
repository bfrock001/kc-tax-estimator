/* Browser storage and file import/export. Everything stays on this device: localStorage for
 * autosave, downloaded JSON files for scenarios and year configs. No network access. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};

  var PREFIX = 'kcfe:v1:';
  var KEYS = { inputs: PREFIX + 'inputs', daylog: PREFIX + 'daylog', ui: PREFIX + 'ui' };
  function overrideKey(year) { return PREFIX + 'tableOverrides:' + year; }

  var available = (function () {
    try { var k = PREFIX + 'probe'; root.localStorage.setItem(k, '1'); root.localStorage.removeItem(k); return true; }
    catch (e) { return false; }
  })();

  function read(key, fallback) {
    if (!available) return fallback;
    try { var s = root.localStorage.getItem(key); return s ? JSON.parse(s) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    if (!available) return false;
    try { root.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function remove(key) { if (available) try { root.localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  /* inputs: { currentYear, years: { '2026': {...input without dayLog...} } } */
  function loadInputs() { return read(KEYS.inputs, { currentYear: null, years: {} }); }
  function saveInputs(v) { return write(KEYS.inputs, v); }
  /* day logs: { '2026': { 'YYYY-MM-DD': entry } } */
  function loadDayLogs() { return read(KEYS.daylog, {}); }
  function saveDayLogs(v) { return write(KEYS.daylog, v); }
  function loadUi() { return read(KEYS.ui, {}); }
  function saveUi(v) { return write(KEYS.ui, v); }

  function loadOverrides(years) {
    var o = {};
    years.forEach(function (y) { var c = read(overrideKey(y), null); if (c) o[y] = c; });
    return o;
  }
  function saveOverride(year, cfg) { return write(overrideKey(year), cfg); }
  function clearOverride(year) { remove(overrideKey(year)); }

  function clearAll() {
    if (!available) return;
    var del = [];
    for (var i = 0; i < root.localStorage.length; i++) {
      var k = root.localStorage.key(i);
      if (k && k.indexOf(PREFIX) === 0) del.push(k);
    }
    del.forEach(remove);
  }

  /* ---------- files ---------- */

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(r.error); };
      r.readAsText(file);
    });
  }

  var SCENARIO_APP = 'kc-fed-state-estimator';

  function scenarioJson(name, year, input) {
    return JSON.stringify({ app: SCENARIO_APP, kind: 'scenario', version: 1, name: name, year: year, savedAt: new Date().toISOString(), input: input }, null, 2);
  }

  function parseScenario(text) {
    var o = JSON.parse(text);
    if (!o || o.app !== SCENARIO_APP || o.kind !== 'scenario' || !o.input) throw new Error('This file is not a scenario saved by this tool.');
    return o;
  }

  /* Year config files: either the app's export or the raw tax-years/<year>.js file. */
  function parseYearConfig(text) {
    var t = text.trim();
    var start = t.indexOf('{');
    var end = t.lastIndexOf('}');
    if (start === -1 || end === -1) throw new Error('No JSON object found in the file.');
    var o = JSON.parse(t.slice(start, end + 1));
    if (!o || typeof o.year !== 'number' || !o.federal) throw new Error('This file does not look like a year config (needs "year" and "federal").');
    return o;
  }

  TA.storage = {
    available: available, KEYS: KEYS,
    loadInputs: loadInputs, saveInputs: saveInputs, loadDayLogs: loadDayLogs, saveDayLogs: saveDayLogs,
    loadUi: loadUi, saveUi: saveUi, loadOverrides: loadOverrides, saveOverride: saveOverride, clearOverride: clearOverride,
    clearAll: clearAll, download: download, readFile: readFile,
    scenarioJson: scenarioJson, parseScenario: parseScenario, parseYearConfig: parseYearConfig
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
