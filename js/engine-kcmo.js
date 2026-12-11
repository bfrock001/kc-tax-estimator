/* Kansas City, Missouri earnings tax: RD-109 and RD-109NR for a nonresident. Pure:
 * computeKcmo(input, cfg) where input.dayLog = { 'YYYY-MM-DD': { cat, partial, ... } }.
 *
 * Whole days only: any day with ANY work inside city limits is an in-city day. Partial days are
 * tracked for the record and never claimed. No proration by hours. Leave days are excluded from
 * both the numerator and the denominator. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var need = C.need;

  var CATEGORIES = {
    office:    { label: 'In-office (KCMO)', worked: true, outside: false },
    travelIn:  { label: 'Business travel inside city', worked: true, outside: false },
    remote:    { label: 'Remote outside city', worked: true, outside: true },
    travelOut: { label: 'Business travel outside city', worked: true, outside: true },
    leave:     { label: 'Leave', worked: false, outside: false }
  };
  var CATEGORY_ORDER = ['office', 'remote', 'travelOut', 'travelIn', 'leave'];

  function isWeekday(t) { var d = new Date(t).getUTCDay(); return d !== 0 && d !== 6; }

  function countDays(dayLog, from, to) {
    var c = { worked: 0, outside: 0, inCity: 0, leave: 0, partial: 0, byCat: {}, missingWeekdays: 0, inCityDates: [] };
    CATEGORY_ORDER.forEach(function (k) { c.byCat[k] = 0; });
    var start = C.parseDate(from), end = C.parseDate(to);
    for (var t = start; t <= end; t += C.DAY) {
      var key = C.fmtDate(t);
      var e = dayLog[key];
      if (!e || !e.cat || !CATEGORIES[e.cat]) { if (isWeekday(t)) c.missingWeekdays++; continue; }
      var cat = CATEGORIES[e.cat];
      c.byCat[e.cat]++;
      if (!cat.worked) { c.leave++; continue; }
      c.worked++;
      if (e.partial) c.partial++;
      if (cat.outside && !e.partial) c.outside++;
      else { c.inCity++; c.inCityDates.push(key); }
    }
    return c;
  }

  function compute(counts, wages, withheld, rate) {
    var nr = {};
    nr.line1 = counts.worked;                         // total days worked everywhere
    nr.line2 = counts.outside;                        // whole days worked outside the city
    nr.line3 = nr.line1 > 0 ? nr.line2 / nr.line1 : 0; // percentage outside
    nr.line4 = wages;                                 // wages subject to the earnings tax (W-2 box 18)
    nr.line5 = nr.line4 * nr.line3;                   // nonresident adjustment -> RD-109
    var rd = {};
    rd.taxableWages = wages;
    rd.nonresidentAdjustment = nr.line5;
    rd.netTaxable = rd.taxableWages - rd.nonresidentAdjustment;
    rd.rate = rate;
    rd.taxDue = rd.netTaxable * rate;
    rd.withheld = withheld;
    rd.refund = withheld - rd.taxDue;                 // positive = refund, negative = balance due
    return { rd109nr: nr, rd109: rd, counts: counts };
  }

  function computeKcmo(rawInput, cfg) {
    var inp = C.normalizeInput(rawInput);
    var kc = need(cfg, 'kcmo.rate');
    var year = cfg.year;
    var warnings = [];
    var settings = inp.kcmo || {};
    var log = inp.dayLog || {};
    var yStart = year + '-01-01', yEnd = year + '-12-31';
    var pStart = settings.partialStart && settings.partialStart.slice(0, 4) === String(year) ? settings.partialStart : null;

    var full = compute(countDays(log, yStart, yEnd), inp.localWagesKCMO, inp.kcmoWithheld, kc.rate);
    full.from = yStart; full.to = yEnd;
    var partial = null;
    if (pStart) {
      partial = compute(countDays(log, pStart, yEnd), inp.localWagesKCMO, inp.kcmoWithheld, kc.rate);
      partial.from = pStart; partial.to = yEnd;
    }
    var mode = settings.box18Mode === 'partial' && partial ? 'partial' : 'full';
    var chosen = mode === 'partial' ? partial : full;

    if (settings.box18Mode === 'partial' && !partial) warnings.push({ level: 'warn', code: 'kcmo-no-start', message: 'Box 18 is set to partial-year, but no withholding start date in ' + year + ' is entered. Using full-year counts.' });
    if (full.counts.missingWeekdays > 0) warnings.push({ level: 'warn', code: 'kcmo-missing', message: full.counts.missingWeekdays + ' weekday(s) in ' + year + ' have no day-log entry. Unlogged days are not counted anywhere; log every working day and mark leave.' });
    if (full.counts.worked > kc.standardWorkYear) warnings.push({ level: 'info', code: 'kcmo-over-standard', message: 'Days worked (' + full.counts.worked + ') exceed the standard work year of ' + kc.standardWorkYear + '. That is allowed if accurate; be ready to explain it.' });
    if (pStart) {
      var before = full.counts.inCityDates.filter(function (d) { return d < pStart; });
      if (before.length) warnings.push({ level: 'error', code: 'kcmo-owe', message: before.length + ' in-city work day(s) fall before withholding began on ' + pStart + '. Earnings tax was due on those days; you may owe rather than be owed.' });
    }
    if (chosen.rd109.refund < 0) warnings.push({ level: 'warn', code: 'kcmo-balance-due', message: 'This computes a balance DUE to the city of $' + Math.abs(chosen.rd109.refund).toFixed(2) + ', not a refund.' });
    if (full.counts.partial > 0) warnings.push({ level: 'info', code: 'kcmo-partial', message: full.counts.partial + ' partial day(s) are counted as in-city days, as RD-109NR requires whole days outside the city.' });

    var difference = partial ? partial.rd109.refund - full.rd109.refund : 0;
    return {
      warnings: warnings,
      mode: mode,
      full: full,
      partial: partial,
      chosen: chosen,
      modeDifference: difference,
      creditableTax: Math.max(0, chosen.rd109.taxDue), // earnings tax actually owed after the refund
      refund: chosen.rd109.refund,
      rate: kc.rate,
      standardWorkYear: kc.standardWorkYear
    };
  }

  /* Pattern prefill. rule = {type:'weekly', weekdays:[2,3]} or {type:'monthlyNth', nth:[1], weekdays:[2,3]}
   * (weekday numbers 0=Sun..6=Sat). Matching weekdays become in-office; other weekdays become
   * `otherCat` (default remote). Weekends are left empty. Existing entries are kept unless overwrite. */
  function generatePattern(year, rule, options) {
    options = options || {};
    var from = C.parseDate(options.from || (year + '-01-01'));
    var to = C.parseDate(options.to || (year + '-12-31'));
    var out = {};
    for (var t = from; t <= to; t += C.DAY) {
      var d = new Date(t);
      var wd = d.getUTCDay();
      if (wd === 0 || wd === 6) continue;
      var inOffice = false;
      if (rule && rule.weekdays && rule.weekdays.indexOf(wd) !== -1) {
        if (rule.type === 'weekly') inOffice = true;
        else if (rule.type === 'monthlyNth') {
          var nth = Math.floor((d.getUTCDate() - 1) / 7) + 1;
          inOffice = (rule.nth || []).indexOf(nth) !== -1;
        }
      }
      out[C.fmtDate(t)] = {
        cat: inOffice ? 'office' : (options.otherCat || 'remote'),
        partial: false,
        location: inOffice ? (options.officeLocation || '') : (options.otherLocation || ''),
        evidence: options.evidence || 'Outlook calendar',
        basis: options.basis || 'reconstructed-outlook',
        note: ''
      };
    }
    return out;
  }

  TA.engineKcmo = { computeKcmo: computeKcmo, countDays: countDays, generatePattern: generatePattern, CATEGORIES: CATEGORIES, CATEGORY_ORDER: CATEGORY_ORDER };
})(typeof globalThis !== 'undefined' ? globalThis : this);
