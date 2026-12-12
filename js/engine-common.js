/* Shared helpers for the engines. Pure functions only: no DOM, no storage, no globals other
 * than the TaxApp namespace. No tax constant (rate, threshold, amount) may appear in this file
 * or any engine file: every such number comes from the year config. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};

  function MissingConstantError(path) {
    this.name = 'MissingConstantError';
    this.path = path;
    this.message = 'Missing tax constant: ' + path;
  }
  MissingConstantError.prototype = Object.create(Error.prototype);

  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }

  function hasNull(v) {
    if (v === null || v === undefined) return true;
    if (typeof v === 'number') return !isFinite(v);
    if (Array.isArray(v)) return v.some(hasNull);
    return false;
  }

  /* Read a constant from the config; throw if it (or anything inside an array) is missing. */
  function need(cfg, path) {
    var v = get(cfg, path);
    if (hasNull(v)) throw new MissingConstantError(path);
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.keys(v).forEach(function (k) {
        if (['source', 'asOf', 'note', 'verified'].indexOf(k) === -1 && hasNull(v[k])) throw new MissingConstantError(path + '.' + k);
      });
    }
    return v;
  }

  function num(x) {
    if (x === null || x === undefined || x === '') return 0;
    var n = typeof x === 'string' ? parseFloat(x.replace(/[$,\s%]/g, '')) : Number(x);
    return isFinite(n) ? n : 0;
  }

  function isBlank(x) { return x === null || x === undefined || (typeof x === 'string' && x.trim() === ''); }

  function sum(arr) { return arr.reduce(function (a, b) { return a + b; }, 0); }
  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
  function pos(x) { return x > 0 ? x : 0; }
  function roundDollar(x) { return Math.round(x); }
  function round2(x) { return Math.round(x * 100) / 100; }

  /* Progressive tax through brackets given as [[lowerBound, rate], ...]. */
  function bracketTax(income, brackets) {
    if (income <= 0) return 0;
    var tax = 0;
    for (var i = 0; i < brackets.length; i++) {
      var lo = brackets[i][0];
      var hi = i + 1 < brackets.length ? brackets[i + 1][0] : Infinity;
      if (income <= lo) break;
      tax += (Math.min(income, hi) - lo) * brackets[i][1];
    }
    return tax;
  }

  function bracketRate(income, brackets) {
    var r = brackets[0][1];
    for (var i = 0; i < brackets.length; i++) if (income >= brackets[i][0]) r = brackets[i][1];
    return r;
  }

  /* Bracket whose range contains `income`: returns {index, lower, upper, rate}. */
  function bracketAt(income, brackets) {
    var idx = 0;
    for (var i = 0; i < brackets.length; i++) if (income >= brackets[i][0]) idx = i;
    return { index: idx, lower: brackets[idx][0], upper: idx + 1 < brackets.length ? brackets[idx + 1][0] : Infinity, rate: brackets[idx][1] };
  }

  /* Published tax-table lookup: tax on the midpoint of the income band, rounded to the dollar.
   * table = {maxIncome, zeroBelow, inclusiveUpper, midpointOffset, bands: [[start, width], ...]}
   * At or above maxIncome the exact computation applies (the forms' tax computation worksheets). */
  function tableTax(income, taxFn, table) {
    if (!table || income >= table.maxIncome) return taxFn(income);
    if (table.inclusiveUpper ? income <= table.zeroBelow : income < table.zeroBelow) return 0;
    var band = null;
    for (var i = 0; i < table.bands.length; i++) {
      var s = table.bands[i][0];
      if (table.inclusiveUpper ? income > s : income >= s) band = table.bands[i];
    }
    if (!band) return roundDollar(taxFn(income));
    var start = band[0], w = band[1];
    var k = table.inclusiveUpper ? Math.ceil((income - start) / w) - 1 : Math.floor((income - start) / w);
    var lo = start + k * w;
    var mid = (lo + lo + w) / 2 + (table.midpointOffset || 0);
    return roundDollar(taxFn(mid));
  }

  /* Missouri-style chart: rows [over, rate, baseTax]; tax = base + rate x (income - over). */
  function chartTax(income, chart) {
    if (income <= 0) return 0;
    var row = chart[0];
    for (var i = 0; i < chart.length; i++) if (income > chart[i][0]) row = chart[i];
    return row[2] + row[1] * (income - row[0]);
  }

  function fsKey(fs) { return fs === 'mfj' ? 'mfj' : 'single'; }

  /* ---------- input model ---------- */

  var NUMERIC_KEYS = [
    'wages', 'fedWithholdingW2', 'ssTaxW2', 'medicareTaxW2', 'moWages', 'moWithholding', 'ksWages', 'ksWithholding',
    'localWagesKCMO', 'kcmoWithheld', 'kcmoDaysWorked', 'kcmoDaysOutside', 'hsaPayroll', 'spouseHsaPayroll', 'spouseHsaDirect',
    'pension', 'plan401k', 'iraDist', 'inheritedIraDist', 'rothConversion', 'iraYearEndBalance', 'iraBasis',
    'inheritedIraBalance', 'fedWithholding1099R', 'stateWithholding1099R',
    'interest', 'usTreasuryInterest', 'taxExemptNonKS', 'taxExemptKS', 'taxExemptMoIssuers',
    'stGain', 'ltGain', 'stCarryover', 'ltCarryover', 'otherIncome', 'section199aDividends', 'foreignTaxPaid', 'foreignSourceIncome',
    'ssBenefits', 'spouseSsBenefits', 'medicarePremiums',
    'hsaDirect', 'hsaMonths', 'otherAdjustments',
    'healthPremiums', 'ltcPremiumsYou', 'ltcPremiumsSpouse', 'dentalVision', 'prescriptions', 'doctorOther',
    'realEstateTax', 'stateLocalIncomeTaxManual', 'saltPriorYearPaid', 'personalPropertyTax',
    'mortgageInterest', 'mortgageInsurance', 'charityCash', 'charityNonCash',
    'ksOtherAdditions', 'ksOtherSubtractions', 'ksFthbContribution',
    'birthYear', 'birthMonth', 'spouseBirthYear', 'spouseBirthMonth', 'year',
    'divOrdinary', 'divQualified', 'divCapGainDist', 'divUsgo'
  ];
  var OPTIONAL_NUMERIC_KEYS = ['priorFedAgi', 'priorFedTax', 'priorKsTax', 'priorMoTax', 'iraBalanceBefore'];

  function defaultInput(year) {
    var o = {};
    NUMERIC_KEYS.forEach(function (k) { o[k] = 0; });
    OPTIONAL_NUMERIC_KEYS.forEach(function (k) { o[k] = null; });
    o.year = year || new Date().getFullYear();
    o.filingStatus = 'mfj';
    o.residence = 'KS';
    o.workState = 'none';
    o.worksInKCMO = false;
    o.paysEstimates = false;
    o.hsaCoverage = 'self';
    o.hsaMonths = 12;
    o.spouseHasHsa = false;
    o.saltIncomeTaxMode = 'auto';
    o.ack8283 = false;
    o.holdings = [];
    o.medicalMiles = [];
    o.fedEst = [0, 1, 2, 3].map(function () { return { amount: 0, date: '' }; });
    o.ksEst = [0, 1, 2, 3].map(function () { return { amount: 0, date: '' }; });
    o.conversionDate = '';
    o.divLog = [];
    o.divProj = { mode: 'pace', remOrdinary: '', remQualified: '' };
    o.alloc = {};
    return o;
  }

  /* How dividends were entered: 'simple' totals or 'detail' (one row per holding). Inputs saved
   * before the choice existed stay on 'detail' when they have holdings or a dividend log. */
  function dividendEntry(raw) {
    raw = raw || {};
    if (raw.divEntry === 'simple' || raw.divEntry === 'detail') return raw.divEntry;
    return (raw.holdings && raw.holdings.length) || (raw.divLog && raw.divLog.length) ? 'detail' : 'simple';
  }

  /* Qualified dividends as typed: dollars, or with mode 'pct' a percent of ordinary. `share` is
   * the qualified fraction of ordinary (null when unknown), used by the dividend log. */
  function qualifiedOf(ordinary, value, mode) {
    var v = num(value);
    if (mode !== 'pct') return { qualified: v, share: ordinary > 0 ? clamp(v / ordinary, 0, 1) : null, over: false };
    var pct = clamp(v, 0, 100);
    return { qualified: ordinary * pct / 100, share: isBlank(value) ? null : pct / 100, over: v > 100 };
  }

  /* Simple totals become one holding, so the engines see a single shape. */
  function simpleHoldings(o, raw) {
    if (!(o.divOrdinary || o.divQualified || o.divCapGainDist || o.divUsgo)) return [];
    var q = qualifiedOf(o.divOrdinary, raw.divQualified, raw.divQualMode);
    return [{ name: 'All dividends', ordinary: o.divOrdinary, qualified: q.qualified, qualShare: q.share, qualPctOver: q.over, capGainDist: o.divCapGainDist,
      usgoPct: o.divOrdinary > 0 ? clamp(o.divUsgo / o.divOrdinary * 100, 0, 100) : 0, treasuryFund: false }];
  }

  function normalizeInput(raw) {
    raw = raw || {};
    var o = defaultInput(num(raw.year) || null);
    Object.keys(raw).forEach(function (k) { o[k] = raw[k]; });
    NUMERIC_KEYS.forEach(function (k) { o[k] = num(raw[k] !== undefined ? raw[k] : o[k]); });
    if (isBlank(raw.hsaMonths)) o.hsaMonths = 12;
    o.spouseHasHsa = !!raw.spouseHasHsa;
    OPTIONAL_NUMERIC_KEYS.forEach(function (k) { o[k] = isBlank(raw[k]) ? null : num(raw[k]); });
    /* Form 8606 line 6 is the Dec 31 value AFTER the conversion and distributions. When the
     * balance before them is given, derive it, so changing the conversion keeps it consistent. */
    if (o.iraBalanceBefore !== null) o.iraYearEndBalance = pos(o.iraBalanceBefore - o.rothConversion - o.iraDist);
    o.filingStatus = fsKey(raw.filingStatus || o.filingStatus);
    o.divEntry = dividendEntry(raw);
    /* holdingsBuilt stops a second pass (projection, annualizing) rebuilding over adjusted amounts */
    var build = o.divEntry === 'simple' && !raw.holdingsBuilt;
    if (build) o.holdingsBuilt = true;
    o.holdings = build ? simpleHoldings(o, raw) : (raw.holdings || []).map(function (h) {
      var q = qualifiedOf(num(h.ordinary), h.qualified, h.qualMode);
      return {
        name: h.name || '', ordinary: num(h.ordinary), qualified: q.qualified,
        qualShare: h.qualShare !== undefined ? h.qualShare : q.share, qualPctOver: !!h.qualPctOver || q.over,
        capGainDist: num(h.capGainDist), usgoPct: clamp(num(h.usgoPct), 0, 100), treasuryFund: !!h.treasuryFund,
        reit: num(h.reit), foreignTax: num(h.foreignTax)
      };
    });
    /* REIT dividends and foreign tax typed per holding replace the single totals */
    var rowReit = sum(o.holdings.map(function (h) { return h.reit || 0; }));
    var rowForeign = sum(o.holdings.map(function (h) { return h.foreignTax || 0; }));
    if (rowReit > 0) o.section199aDividends = rowReit;
    if (rowForeign > 0) o.foreignTaxPaid = rowForeign;
    o.divLog = (raw.divLog || []).map(function (e) {
      return { date: (e && e.date) || '', name: (e && e.name) || '', ordinary: num(e && e.ordinary), qualified: num(e && e.qualified),
        qualifiedBlank: !!(e && (e.qualifiedBlank || isBlank(e.qualified))) };
    });
    var dp = raw.divProj || {};
    o.divProj = { mode: ['pace', 'none', 'manual'].indexOf(dp.mode) !== -1 ? dp.mode : 'pace', remOrdinary: num(dp.remOrdinary), remQualified: num(dp.remQualified) };
    o.medicalMiles = (raw.medicalMiles || []).map(num);
    ['fedEst', 'ksEst'].forEach(function (k) {
      var src = raw[k] || [];
      o[k] = [0, 1, 2, 3].map(function (i) { return { amount: num(src[i] && src[i].amount), date: (src[i] && src[i].date) || '' }; });
    });
    o.alloc = raw.alloc || {};
    return o;
  }

  function ageAtYearEnd(year, birthYear) { return birthYear > 0 ? year - birthYear : null; }

  /* People on the return with their age at the end of `year`. */
  function people(inp, year) {
    var list = [{ who: 'you', age: ageAtYearEnd(year, inp.birthYear), birthYear: inp.birthYear, birthMonth: inp.birthMonth }];
    if (inp.filingStatus === 'mfj') list.push({ who: 'spouse', age: ageAtYearEnd(year, inp.spouseBirthYear), birthYear: inp.spouseBirthYear, birthMonth: inp.spouseBirthMonth });
    return list;
  }

  /* ---------- dates ---------- */

  function parseDate(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  }
  function fmtDate(t) {
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  var DAY = 86400000;
  function daysBetween(a, b) { return Math.round((b - a) / DAY); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  TA.common = {
    MissingConstantError: MissingConstantError,
    get: get, need: need, num: num, isBlank: isBlank, sum: sum, clamp: clamp, pos: pos,
    roundDollar: roundDollar, round2: round2,
    bracketTax: bracketTax, bracketRate: bracketRate, bracketAt: bracketAt, tableTax: tableTax, chartTax: chartTax,
    fsKey: fsKey, NUMERIC_KEYS: NUMERIC_KEYS, OPTIONAL_NUMERIC_KEYS: OPTIONAL_NUMERIC_KEYS,
    defaultInput: defaultInput, normalizeInput: normalizeInput, dividendEntry: dividendEntry, ageAtYearEnd: ageAtYearEnd, people: people,
    parseDate: parseDate, fmtDate: fmtDate, daysBetween: daysBetween, isLeap: isLeap, DAY: DAY
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
