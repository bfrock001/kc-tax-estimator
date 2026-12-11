/* Orchestration and the Roth conversion planner. Pure functions.
 *   computeAll(input, cfg, opts)        -> {fed, mo, kcmo, ks, est, totals, missing, warnings}
 *   headroom(input, cfg, overrides)     -> rows: how much more can be converted before each threshold
 *   chart(input, cfg, overrides, opts)  -> points: tax and marginal rate by conversion amount
 *   irmaa(magi, fs, premiumYear, people, overrides) -> informational Medicare tier (never a tax)
 * Order of operations: federal -> Missouri -> KCMO -> Kansas (Kansas credit needs MO and KCMO). */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;

  /* Only a Kansas resident (optionally working in Missouri) is supported for state returns.
   * Anything else runs federal only and says so, rather than producing a wrong state number. */
  function routing(inp) {
    var res = inp.residence || 'KS';
    var work = inp.workState || 'none';
    var unsupported = res !== 'KS' || (work !== 'none' && work !== 'KS' && work !== 'MO');
    return {
      federal: true,
      unsupported: unsupported,
      missouri: !unsupported && (work === 'MO' || C.num(inp.moWages) > 0),
      kcmo: !!inp.worksInKCMO,
      kansas: !unsupported
    };
  }

  function safe(fn, missing, label) {
    try { return fn(); }
    catch (e) {
      if (e && e.name === 'MissingConstantError') { missing.push({ engine: label, path: e.path }); return null; }
      throw e;
    }
  }

  function computeAll(rawInput, cfg, opts) {
    opts = opts || {};
    var inp = C.normalizeInput(rawInput);
    var route = routing(inp);
    var missing = [];
    var out = { route: route, missing: missing, year: cfg.year };
    out.fed = safe(function () { return TA.engineFederal.computeFederal(inp, cfg, opts); }, missing, 'Federal');
    if (!out.fed) { out.totals = null; return out; }
    out.mo = route.missouri ? safe(function () { return TA.engineMissouri.computeMissouri(inp, out.fed, cfg, opts); }, missing, 'Missouri') : null;
    out.kcmo = route.kcmo ? safe(function () { return TA.engineKcmo.computeKcmo(inp, cfg); }, missing, 'KCMO') : null;
    out.ks = route.kansas ? safe(function () {
      return TA.engineKansas.computeKansas(inp, out.fed, cfg, {
        moTax: out.mo ? out.mo.moTax : 0,
        moSourceIncome: out.mo ? out.mo.moSourceIncome : 0,
        kcmoCreditable: out.kcmo ? out.kcmo.creditableTax : 0
      }, opts);
    }, missing, 'Kansas') : null;
    if (!opts.skipEstimated && inp.paysEstimates) {
      out.est = safe(function () { return TA.engineEstimated.computeEstimated(inp, cfg, out); }, missing, 'Estimated tax');
    }
    out.totals = totals(out);
    out.warnings = [].concat(
      tag(out.fed && out.fed.warnings, 'Federal'), tag(out.mo && out.mo.warnings, 'Missouri'),
      tag(out.kcmo && out.kcmo.warnings, 'KCMO'), tag(out.ks && out.ks.warnings, 'Kansas'),
      tag(out.est && out.est.warnings, 'Estimated tax'));
    return out;
  }

  function tag(list, src) { return (list || []).map(function (w) { return Object.assign({ source: src }, w); }); }

  function totals(r) {
    var t = {};
    t.federal = r.fed ? r.fed.totalTax : 0;
    t.missouri = r.mo ? r.mo.moTax : 0;
    t.kcmo = r.kcmo ? Math.max(0, r.kcmo.chosen.rd109.taxDue) : 0;
    t.kansas = r.ks ? r.ks.taxAfterCredits : 0;
    t.total = t.federal + t.missouri + t.kcmo + t.kansas;
    t.agi = r.fed ? r.fed.agi : 0;
    var gross = r.fed ? r.fed.totalIncome + r.fed.taxExemptInterest + (r.fed.ssGross - r.fed.ssTaxable) + (r.fed.iraGross - r.fed.iraTaxable) : 0;
    t.effectiveOnAgi = t.agi > 0 ? t.total / t.agi : 0;
    t.grossIncome = gross;
    return t;
  }

  /* ---------- IRMAA (informational only; never added to tax) ---------- */

  function monthsEnrolled(person, premiumYear) {
    if (!person || !(person.birthYear > 0)) return 0;
    var age = premiumYear - person.birthYear;
    if (age < 65) return 0;
    if (age > 65) return 12;
    var m = person.birthMonth >= 1 && person.birthMonth <= 12 ? person.birthMonth : 1;
    return 12 - m + 1; // Medicare starts the first day of the month you turn 65
  }

  function irmaaTierIndex(magi, fs, tiers) {
    var col = fs === 'mfj' ? 1 : 0;
    var idx = 0;
    for (var i = 1; i < tiers.length; i++) {
      var last = i === tiers.length - 1;
      if (last ? magi >= tiers[i][col] : magi > tiers[i][col]) idx = i;
    }
    return idx;
  }

  function irmaa(magi, fs, taxYear, ppl, overrides) {
    var premiumYear = taxYear + 2;
    var src = TA.tables.irmaaFor(premiumYear, overrides);
    if (!src) return null;
    var tiers = src.table.tiers;
    var col = fs === 'mfj' ? 1 : 0;
    var idx = irmaaTierIndex(magi, fs, tiers);
    var base = tiers[0];
    var row = tiers[idx];
    var next = idx + 1 < tiers.length ? tiers[idx + 1] : null;
    var surchargeMonthly = (row[2] - base[2]) + row[3];
    var enrolled = ppl.map(function (p) { return { who: p.who, months: monthsEnrolled(p, premiumYear) }; });
    var annual = C.sum(enrolled.map(function (e) { return e.months * surchargeMonthly; }));
    var nextAnnual = next ? C.sum(enrolled.map(function (e) { return e.months * ((next[2] - base[2]) + next[3]); })) : null;
    var enrolledCount = enrolled.filter(function (e) { return e.months > 0; }).length;
    return {
      enrolledCount: enrolledCount,
      nextTierAnnualIncrease: nextAnnual === null ? null : nextAnnual - annual,
      taxYear: taxYear, premiumYear: premiumYear, tableYear: src.usedYear, exact: src.exact,
      magi: magi, tier: idx, tierCount: tiers.length,
      partBMonthly: row[2], partDMonthly: row[3], surchargeMonthlyPerPerson: surchargeMonthly,
      enrolled: enrolled, annualSurcharge: annual,
      nextThreshold: next ? next[col] : null,
      roomToNext: next ? next[col] - magi + (idx + 1 === tiers.length - 1 ? 0 : 1) : null,
      thresholds: tiers.map(function (t) { return t[col]; }),
      note: src.exact ? '' : 'The ' + premiumYear + ' IRMAA table is not published yet; the ' + src.usedYear + ' table is shown as a proxy. Thresholds are indexed and will move.'
    };
  }

  /* ---------- headroom ---------- */

  function withConversion(inp, c) { var o = Object.assign({}, inp); o.rothConversion = c; return o; }

  function fedAt(inp, cfg, c) { return TA.engineFederal.computeFederal(withConversion(inp, c), cfg, { exact: true }); }

  /* Smallest conversion c in [0, hi] with metric(c) >= target (metric nondecreasing in c). */
  function solve(metric, target, hi) {
    if (metric(0) >= target) return 0;
    if (metric(hi) < target) return null;
    var lo = 0;
    while (hi - lo > 1) {
      var mid = Math.floor((lo + hi) / 2);
      if (metric(mid) >= target) hi = mid; else lo = mid;
    }
    return hi;
  }

  function headroom(rawInput, cfg, overrides) {
    var inp = C.normalizeInput(rawInput);
    var fs = inp.filingStatus;
    var cur = inp.rothConversion;
    var HI = 5000000;
    var rows = [];
    var base = fedAt(inp, cfg, cur);
    function add(label, metricName, metric, target, group) {
      if (target === null || target === undefined || !isFinite(target)) return;
      var at = solve(metric, target, HI);
      var after = null;
      if (at !== null) {
        var a = computeAll(withConversion(inp, at), cfg, { exact: true, skipEstimated: true });
        var b = computeAll(withConversion(inp, at + 100), cfg, { exact: true, skipEstimated: true });
        if (a.totals && b.totals) after = { federal: (b.totals.federal - a.totals.federal) / 100, total: (b.totals.total - a.totals.total) / 100 };
      }
      rows.push({
        group: group, label: label, metric: metricName, target: target, currentValue: metric(cur),
        conversionAt: at, headroom: at === null ? null : at - cur,
        past: at !== null && at <= cur && metric(cur) >= target,
        rateAfter: after
      });
    }
    var ord = function (c) { return fedAt(inp, cfg, c).ordinaryTaxable; };
    var ti = function (c) { return fedAt(inp, cfg, c).taxableIncome; };
    var agi = function (c) { return fedAt(inp, cfg, c).agi; };
    var magiI = function (c) { return fedAt(inp, cfg, c).magiIrmaa; };

    var br = cfg.federal.ordinaryBrackets[fs];
    for (var i = 1; i < br.length - 1; i++) { // the lowest bracket's top is always crossed; start at the second
      add('Top of the ' + +(br[i][1] * 100).toFixed(2) + '% bracket', 'ordinary taxable income', ord, br[i + 1][0], 'bracket');
    }
    if (base.qualifiedDividends + base.scheduleD.netCapitalGain > 0) {
      add('0% capital gains ceiling (gains start at 15%)', 'taxable income', ti, cfg.federal.capitalGainsBrackets[fs][1][0], 'capgains');
    }
    if (base.senior && base.senior.perPerson && base.senior.perPerson.length) {
      add('Senior deduction starts phasing out', 'MAGI', agi, base.senior.phaseOutStart + 0.01, 'senior');
      add('Senior deduction fully phased out', 'MAGI', agi, base.senior.fullyPhasedOutAt, 'senior');
    }
    add('Net investment income tax begins', 'MAGI', agi, cfg.federal.niit.threshold[fs] + 0.01, 'niit');

    /* SALT cap: above the phase-out start each extra dollar of AGI removes phaseOutRate of the cap, so the
     * effective rate is higher than the bracket rate until the cap reaches its floor or your SALT total. */
    var sc = cfg.federal.saltCap;
    var salt = base.itemized && base.itemizes ? base.itemized.salt : null;
    if (sc && salt && salt.total > sc.floor[fs]) {
      var start = sc.phaseOutStart[fs];
      add('SALT cap starts to shrink (' + +(sc.phaseOutRate * 100).toFixed(2) + '% of AGI over this)', 'MAGI', agi, start + 0.01, 'salt');
      if (salt.total < sc.cap[fs]) {
        add('SALT deduction starts to be limited (cap falls to your ' + Math.round(salt.total) + ' of SALT)', 'MAGI', agi, start + (sc.cap[fs] - salt.total) / sc.phaseOutRate + 0.01, 'salt');
      }
      add('SALT cap reaches its floor (no further loss)', 'MAGI', agi, start + (sc.cap[fs] - sc.floor[fs]) / sc.phaseOutRate, 'salt');
    }

    var src = TA.tables.irmaaFor(cfg.year + 2, overrides);
    if (src) {
      var col = fs === 'mfj' ? 1 : 0;
      src.table.tiers.forEach(function (t, i) {
        if (i === 0) return;
        var last = i === src.table.tiers.length - 1;
        add('IRMAA tier ' + i + ' (' + (cfg.year + 2) + ' premiums' + (src.exact ? '' : ', proxy ' + src.usedYear + ' table') + ')', 'IRMAA MAGI', magiI, last ? t[col] : t[col] + 1, 'irmaa');
      });
    }
    rows.sort(function (a, b) { return (a.conversionAt === null ? Infinity : a.conversionAt) - (b.conversionAt === null ? Infinity : b.conversionAt); });
    var byLabel = {};
    rows.forEach(function (r) { byLabel[r.label] = r; });
    return { current: cur, rows: rows, byLabel: byLabel };
  }

  /* ---------- marginal-rate chart ---------- */

  function totalTaxAt(inp, cfg, c, exact) {
    var r = computeAll(withConversion(inp, c), cfg, { exact: exact, skipEstimated: true });
    return r;
  }

  function chart(rawInput, cfg, overrides, opts) {
    opts = opts || {};
    var inp = C.normalizeInput(rawInput);
    var step = opts.step || 2500;
    var max = opts.max || Math.max(300000, Math.ceil((inp.rothConversion + 150000) / step) * step);
    var pts = [];
    var ppl = C.people(inp, cfg.year);
    for (var c = 0; c <= max; c += step) {
      var a = totalTaxAt(inp, cfg, c, true);
      var b = totalTaxAt(inp, cfg, c + 100, true);
      if (!a.totals || !b.totals) break;
      var irm = irmaa(a.fed.magiIrmaa, inp.filingStatus, cfg.year, ppl, overrides);
      pts.push({
        conversion: c,
        federalTax: a.totals.federal, stateTax: a.totals.kansas + a.totals.missouri, totalTax: a.totals.total,
        marginalFederal: (b.totals.federal - a.totals.federal) / 100,
        marginalTotal: (b.totals.total - a.totals.total) / 100,
        agi: a.fed.agi, magiIrmaa: a.fed.magiIrmaa,
        irmaaTier: irm ? irm.tier : null, irmaaAnnual: irm ? irm.annualSurcharge : null
      });
    }
    return { step: step, max: max, points: pts };
  }

  /* Marginal rate on the next $100 of conversion at the current plan. */
  function marginal(rawInput, cfg, exact) {
    var inp = C.normalizeInput(rawInput);
    var a = totalTaxAt(inp, cfg, inp.rothConversion, exact);
    var b = totalTaxAt(inp, cfg, inp.rothConversion + 100, exact);
    if (!a.totals || !b.totals) return null;
    return { federal: (b.totals.federal - a.totals.federal) / 100, total: (b.totals.total - a.totals.total) / 100, kansas: (b.totals.kansas - a.totals.kansas) / 100 };
  }

  /* Cost of the conversion itself: tax with the conversion minus tax with none. */
  function conversionCost(rawInput, cfg) {
    var inp = C.normalizeInput(rawInput);
    var w = totalTaxAt(inp, cfg, inp.rothConversion, false);
    var wo = totalTaxAt(inp, cfg, 0, false);
    if (!w.totals || !wo.totals) return null;
    var d = { federal: w.totals.federal - wo.totals.federal, kansas: w.totals.kansas - wo.totals.kansas, missouri: w.totals.missouri - wo.totals.missouri };
    d.total = d.federal + d.kansas + d.missouri;
    d.average = inp.rothConversion > 0 ? d.total / inp.rothConversion : 0;
    return d;
  }

  TA.planner = {
    routing: routing, computeAll: computeAll, totals: totals, irmaa: irmaa, irmaaTierIndex: irmaaTierIndex,
    monthsEnrolled: monthsEnrolled, headroom: headroom, chart: chart, marginal: marginal, conversionCost: conversionCost, solve: solve
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
