/* Year configs: loading, override merging, and validation. No DOM, no storage access here;
 * storage.js persists edited configs and hands them back in. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* Snapshot of the configs exactly as shipped in tax-years/*.js, taken at load time. */
  var shipped = clone(root.TAX_YEARS || {});

  /* The 18 editable groups shown on the Tax tables tab, in the spec's order. */
  var GROUPS = [
    { title: 'Federal ordinary brackets', paths: ['federal.ordinaryBrackets', 'federal.taxTable'] },
    { title: 'Federal capital gains and qualified dividend brackets', paths: ['federal.capitalGainsBrackets'] },
    { title: 'Standard deduction and age-65 additional amount', paths: ['federal.standardDeduction', 'federal.age65Additional'] },
    { title: 'Senior deduction (Schedule 1-A)', paths: ['federal.seniorDeduction'] },
    { title: 'SALT cap, phase-out and floor', paths: ['federal.saltCap'] },
    { title: 'Charitable floor and non-itemizer amounts', paths: ['federal.charitable'] },
    { title: 'Medical floor, long-term care caps and mileage', paths: ['federal.medical'] },
    { title: 'Net investment income tax', paths: ['federal.niit'] },
    { title: 'Social Security taxability thresholds', paths: ['federal.socialSecurity'] },
    { title: 'HSA limits and catch-up', paths: ['federal.hsa'] },
    { title: 'Capital loss limit', paths: ['federal.capitalLoss'] },
    { title: 'Kansas brackets, deductions and exemptions', paths: ['kansas.brackets', 'kansas.taxTable', 'kansas.standardDeduction', 'kansas.age65Additional', 'kansas.exemptions', 'kansas.firstTimeHomeBuyer', 'kansas.itemized', 'kansas.modifications', 'kansas.otherStateCredit'] },
    { title: 'Kansas Schedule S line labels', paths: ['kansas.scheduleSLabels'] },
    { title: 'Kansas estimated tax (K-40ES / K-210)', paths: ['kansas.estimatedTax'] },
    { title: 'Missouri brackets, deductions and federal tax deduction', paths: ['missouri.brackets', 'missouri.standardDeduction', 'missouri.age65Additional', 'missouri.federalTaxDeduction', 'missouri.modifications', 'missouri.nonresident', 'missouri.estimatedTax'] },
    { title: 'KCMO earnings tax', paths: ['kcmo.rate'] },
    { title: 'IRMAA (Medicare Part B and Part D)', paths: ['irmaa'] },
    { title: 'Federal estimated tax and Form 2210', paths: ['federal.estimatedTax'] },
    { title: 'Federal form line labels', paths: ['federal.formLines'] }
  ];

  var META = ['source', 'asOf', 'note', 'verified'];

  function years() { return Object.keys(shipped).map(Number).sort(); }

  function shippedConfig(year) { return shipped[year] ? clone(shipped[year]) : null; }

  /* overrides: {year: fullEditedConfig}. */
  function getConfig(year, overrides) {
    if (overrides && overrides[year]) return clone(overrides[year]);
    return shippedConfig(year);
  }

  function setPath(obj, path, value) {
    var keys = path.split('.');
    var o = obj;
    for (var i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
  }

  /* IRMAA tiers to use for a given premium year. Falls back to the latest published table. */
  function irmaaFor(premiumYear, overrides) {
    var all = years();
    var cfg = getConfig(premiumYear, overrides);
    if (cfg && cfg.irmaa && cfg.irmaa.tiers && !hasNullDeep(cfg.irmaa.tiers)) return { table: cfg.irmaa, exact: true, usedYear: premiumYear };
    var best = null;
    all.forEach(function (y) {
      var c = getConfig(y, overrides);
      if (c && c.irmaa && c.irmaa.tiers && !hasNullDeep(c.irmaa.tiers) && (!best || y > best.usedYear)) best = { table: c.irmaa, exact: false, usedYear: y };
    });
    return best;
  }

  function hasNullDeep(v) {
    if (v === null || v === undefined) return true;
    if (typeof v === 'number') return !isFinite(v);
    if (Array.isArray(v)) return v.some(hasNullDeep);
    if (typeof v === 'object') return Object.keys(v).some(function (k) { return META.indexOf(k) === -1 && hasNullDeep(v[k]); });
    return false;
  }

  /* ---------- validation: returns a list of findings, never throws, never blocks ---------- */

  function isMonotonic(list, idx, strict) {
    for (var i = 1; i < list.length; i++) {
      var a = list[i - 1][idx], b = list[i][idx];
      if (a == null || b == null) continue;
      if (strict ? !(b > a) : !(b >= a)) return false;
    }
    return true;
  }

  function validate(cfg) {
    var f = [];
    function add(path, msg) { f.push({ path: path, message: msg }); }
    if (!cfg) return [{ path: '', message: 'No config loaded.' }];
    if (['verified', 'unreconciled', 'scaffold', 'validation-only'].indexOf(cfg.status) === -1) add('status', 'Status must be verified, unreconciled, scaffold or validation-only.');

    GROUPS.forEach(function (g) {
      g.paths.forEach(function (p) {
        var grp = C.get(cfg, p);
        if (!grp) { add(p, 'Group is missing.'); return; }
        if (!grp.source) add(p, 'Missing source.');
        if (!grp.asOf) add(p, 'Missing as-of date.');
        walkNulls(grp, p, add);
      });
    });

    function bracketCheck(p, list) {
      if (!Array.isArray(list)) return;
      if (list.length && list[0][0] !== 0) add(p, 'First bracket must start at 0.');
      if (!isMonotonic(list, 0, true)) add(p, 'Bracket thresholds are not strictly increasing.');
      if (!isMonotonic(list, 1, false)) add(p, 'Bracket rates decrease somewhere.');
    }
    ['single', 'mfj'].forEach(function (fs) {
      bracketCheck('federal.ordinaryBrackets.' + fs, C.get(cfg, 'federal.ordinaryBrackets.' + fs));
      bracketCheck('federal.capitalGainsBrackets.' + fs, C.get(cfg, 'federal.capitalGainsBrackets.' + fs));
      bracketCheck('kansas.brackets.' + fs, C.get(cfg, 'kansas.brackets.' + fs));
    });
    var chart = C.get(cfg, 'missouri.brackets.chart');
    if (Array.isArray(chart)) {
      if (!isMonotonic(chart, 0, true)) add('missouri.brackets.chart', 'Missouri chart thresholds are not strictly increasing.');
      if (!isMonotonic(chart, 1, false)) add('missouri.brackets.chart', 'Missouri chart rates decrease somewhere.');
      if (!isMonotonic(chart, 2, false)) add('missouri.brackets.chart', 'Missouri chart base amounts decrease somewhere.');
    }
    var fed = C.get(cfg, 'federal.ordinaryBrackets.single');
    if (Array.isArray(fed) && fed.slice(1).some(function (r) { return r[1] === 0; })) add('federal.ordinaryBrackets', 'A federal ordinary rate of zero is implausible.');

    var tiers = C.get(cfg, 'irmaa.tiers');
    if (Array.isArray(tiers)) {
      if (!isMonotonic(tiers, 0, true) || !isMonotonic(tiers, 1, true)) add('irmaa.tiers', 'IRMAA tier thresholds overlap or are out of order.');
      if (!isMonotonic(tiers, 2, true)) add('irmaa.tiers', 'Part B premiums do not increase tier to tier.');
      if (!isMonotonic(tiers, 3, false)) add('irmaa.tiers', 'Part D surcharges decrease somewhere.');
    }

    var mustBePositive = [
      'federal.standardDeduction.single', 'federal.standardDeduction.mfj', 'federal.age65Additional.single', 'federal.age65Additional.mfj',
      'federal.seniorDeduction.amountPerPerson', 'federal.seniorDeduction.phaseOutRate', 'federal.saltCap.cap.single', 'federal.saltCap.cap.mfj',
      'federal.medical.floorPct', 'federal.niit.rate', 'federal.niit.threshold.single', 'federal.niit.threshold.mfj',
      'federal.socialSecurity.base1.single', 'federal.socialSecurity.base1.mfj', 'federal.socialSecurity.base2.single', 'federal.socialSecurity.base2.mfj',
      'federal.hsa.limit.self', 'federal.hsa.limit.family', 'federal.capitalLoss.annualLimit.single', 'federal.capitalLoss.annualLimit.mfj',
      'federal.estimatedTax.safeHarborCurrentPct', 'federal.estimatedTax.safeHarborPriorPct',
      'kansas.standardDeduction.single', 'kansas.standardDeduction.mfj', 'kansas.exemptions.single', 'kansas.exemptions.mfj',
      'kansas.firstTimeHomeBuyer.annualLimit.single', 'kansas.firstTimeHomeBuyer.annualLimit.mfj',
      'kansas.estimatedTax.threshold', 'missouri.standardDeduction.single', 'missouri.standardDeduction.mfj',
      'kcmo.rate.rate', 'kcmo.rate.standardWorkYear'
    ];
    mustBePositive.forEach(function (p) {
      var v = C.get(cfg, p);
      if (v === 0) add(p, 'Zero is implausible here.');
    });

    ['federal.estimatedTax.dueDates', 'kansas.estimatedTax.dueDates'].forEach(function (p) {
      var d = C.get(cfg, p);
      if (Array.isArray(d)) {
        for (var i = 1; i < d.length; i++) if (d[i] && d[i - 1] && d[i] <= d[i - 1]) add(p, 'Due dates are out of order.');
        if (d.length !== 4) add(p, 'Expected four due dates.');
      }
    });
    ['federal.estimatedTax.underpaymentRates', 'kansas.estimatedTax.penaltyRates'].forEach(function (p) {
      var r = C.get(cfg, p);
      if (Array.isArray(r) && !isMonotonic(r, 0, true)) add(p, 'Rate start dates are out of order.');
    });
    var ltc = C.get(cfg, 'federal.medical.ltcAgeCaps');
    if (Array.isArray(ltc) && !isMonotonic(ltc, 0, true)) add('federal.medical.ltcAgeCaps', 'Age caps are out of order.');
    return f;
  }

  function walkNulls(v, path, add) {
    if (v === null || v === undefined) { add(path, 'Value is missing (null). Fill it from the primary source.'); return; }
    if (Array.isArray(v)) {
      if (v.some(hasNullDeep)) add(path, 'Contains missing (null) values.');
      return;
    }
    if (typeof v === 'object') {
      Object.keys(v).forEach(function (k) {
        if (k === 'asOf' || k === 'note') return;
        if (META.indexOf(k) !== -1) return;
        walkNulls(v[k], path + '.' + k, add);
      });
    }
  }

  TA.tables = {
    GROUPS: GROUPS, META: META,
    years: years, shippedConfig: shippedConfig, getConfig: getConfig, irmaaFor: irmaaFor,
    validate: validate, setPath: setPath, clone: clone, hasNullDeep: hasNullDeep
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
