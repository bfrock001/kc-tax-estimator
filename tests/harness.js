/* Test harness shared by tests/index.html (browser) and tests/run-node.js (node).
 * A case is a plain object; adding one needs no new code:
 *   { id, name, year, kind: 'federal'|'all'|'kcmo'|'planner'|'payplan', exact: true|false,
 *     asOf: 'YYYY-MM-DD',                    // payplan only: the date the plan is run as of
 *     patch: { 'config.path': value },       // test-only config values, e.g. for a scaffold year
 *     input: { ...input fields..., dayLogPattern: [...] },
 *     expect: { 'result.path': 123.45 | true | 'text' | {gt: n} | {lt: n} | {same: 'other.path'} },
 *     warnings: ['code', ...],                // warning codes that must be present
 *     tol: 0.01 }
 * dayLogPattern items fill weekdays of the case year in order:
 *   { cat: 'remote', count: 200, partial: false }  (continues where the previous item stopped)
 *   { cat: 'office', from: '2026-07-01', to: '2026-12-31' } (all weekdays in a range) */
(function (root) {
  'use strict';
  var TA = root.TaxApp;
  var C = TA.common;

  function expandDayLog(year, pattern) {
    var log = {};
    var cursor = C.parseDate(year + '-01-01');
    var end = C.parseDate(year + '-12-31');
    function isWd(t) { var d = new Date(t).getUTCDay(); return d !== 0 && d !== 6; }
    pattern.forEach(function (p) {
      var entry = function () { return { cat: p.cat, partial: !!p.partial, location: '', evidence: 'test', basis: 'test', note: '' }; };
      if (p.from) {
        for (var t = C.parseDate(p.from); t <= C.parseDate(p.to); t += C.DAY) if (isWd(t)) log[C.fmtDate(t)] = entry();
        return;
      }
      var n = 0;
      while (n < p.count && cursor <= end) {
        if (isWd(cursor)) { log[C.fmtDate(cursor)] = entry(); n++; }
        cursor += C.DAY;
      }
    });
    return log;
  }

  function prepare(tc) {
    var cfg = TA.tables.shippedConfig(tc.year);
    if (!cfg) throw new Error('No config for ' + tc.year);
    Object.keys(tc.patch || {}).forEach(function (p) { TA.tables.setPath(cfg, p, tc.patch[p]); });
    var input = JSON.parse(JSON.stringify(tc.input || {}));
    input.year = tc.year;
    if (input.dayLogPattern) { input.dayLog = expandDayLog(tc.year, input.dayLogPattern); delete input.dayLogPattern; }
    return { cfg: cfg, input: input };
  }

  function run(tc) {
    var p = prepare(tc);
    var opts = { exact: tc.exact !== false };
    switch (tc.kind || 'federal') {
      case 'federal': return TA.engineFederal.computeFederal(p.input, p.cfg, opts);
      case 'all': return TA.planner.computeAll(p.input, p.cfg, opts);
      case 'kcmo': return TA.engineKcmo.computeKcmo(p.input, p.cfg);
      case 'planner': {
        var inp = C.normalizeInput(p.input);
        var fed = TA.engineFederal.computeFederal(inp, p.cfg, opts);
        return {
          fed: fed,
          irmaa: TA.planner.irmaa(fed.magiIrmaa, inp.filingStatus, p.cfg.year, C.people(inp, p.cfg.year), null),
          headroom: TA.planner.headroom(inp, p.cfg, null),
          marginal: TA.planner.marginal(inp, p.cfg, true)
        };
      }
      case 'payplan': return TA.enginePayplan.compute(p.input, p.cfg, tc.asOf);
      default: throw new Error('Unknown kind ' + tc.kind);
    }
  }

  function allWarnings(res) {
    if (res.warnings && res.warnings.length) return res.warnings;
    return [];
  }

  function check(tc) {
    var out = { id: tc.id, name: tc.name, pass: true, results: [] };
    var res;
    try { res = run(tc); }
    catch (e) { out.pass = false; out.error = (e && e.message) || String(e); return out; }
    var tol = tc.tol != null ? tc.tol : 0.01;
    Object.keys(tc.expect || {}).forEach(function (path) {
      var exp = tc.expect[path];
      var act = C.get(res, path);
      var ok, shown = exp;
      if (exp && typeof exp === 'object') {
        if ('gt' in exp) { ok = typeof act === 'number' && act > exp.gt; shown = '> ' + exp.gt; }
        else if ('lt' in exp) { ok = typeof act === 'number' && act < exp.lt; shown = '< ' + exp.lt; }
        else if ('same' in exp) { var o = C.get(res, exp.same); ok = typeof act === 'number' && Math.abs(act - o) <= tol; shown = '= ' + exp.same + ' (' + o + ')'; }
        else if ('approx' in exp) { ok = typeof act === 'number' && Math.abs(act - exp.approx) <= (exp.tol || tol); shown = exp.approx + ' +/- ' + (exp.tol || tol); }
      } else if (typeof exp === 'number') ok = typeof act === 'number' && Math.abs(act - exp) <= tol;
      else ok = act === exp;
      if (!ok) out.pass = false;
      out.results.push({ path: path, expected: shown, actual: act, ok: ok });
    });
    var codes = allWarnings(res).map(function (w) { return w.code; });
    (tc.warnings || []).forEach(function (code) {
      var ok = codes.indexOf(code) !== -1;
      if (!ok) out.pass = false;
      out.results.push({ path: 'warning ' + code, expected: 'present', actual: ok ? 'present' : 'absent (' + codes.join(', ') + ')', ok: ok });
    });
    return out;
  }

  function runAll() {
    var cases = root.TEST_CASES || [];
    var results = cases.map(check);
    var configs = TA.tables.years().map(function (y) {
      var cfg = TA.tables.shippedConfig(y);
      return { year: y, status: cfg.status, findings: TA.tables.validate(cfg) };
    });
    return {
      results: results, configs: configs,
      passed: results.filter(function (r) { return r.pass; }).length,
      failed: results.filter(function (r) { return !r.pass; }).length
    };
  }

  root.TestHarness = { runAll: runAll, check: check, run: run, expandDayLog: expandDayLog };
})(typeof globalThis !== 'undefined' ? globalThis : this);
