/* Estimated taxes: federal 1040-ES with Form 2210 (regular and Schedule AI annualized
 * methods), Kansas K-40ES with Schedule K-210, Missouri requirement display.
 * Pure: computeEstimated(input, cfg, results) where results = {fed, ks, mo, kcmo} from the
 * full-year run. Annualized periods re-run the engines on annualized income. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var need = C.need, pos = C.pos, sum = C.sum;

  /* Numeric inputs that represent amounts received or paid during the year (scaled for
   * annualization). Balances, basis, carryovers, ages and prior-year figures are not. */
  var SCALE_KEYS = ['wages', 'pension', 'plan401k', 'iraDist', 'inheritedIraDist', 'rothConversion', 'interest',
    'usTreasuryInterest', 'taxExemptNonKS', 'taxExemptKS', 'taxExemptMoIssuers', 'stGain', 'ltGain', 'otherIncome',
    'section199aDividends', 'foreignTaxPaid', 'foreignSourceIncome',
    'ssBenefits', 'spouseSsBenefits', 'medicarePremiums', 'hsaDirect', 'hsaPayroll', 'spouseHsaDirect', 'spouseHsaPayroll', 'otherAdjustments',
    'healthPremiums', 'ltcPremiumsYou', 'ltcPremiumsSpouse', 'dentalVision', 'prescriptions', 'doctorOther',
    'realEstateTax', 'stateLocalIncomeTaxManual', 'saltPriorYearPaid', 'personalPropertyTax', 'mortgageInterest',
    'mortgageInsurance', 'charityCash', 'charityNonCash', 'moWages', 'ksWages', 'localWagesKCMO',
    'ksWithholding', 'moWithholding', 'kcmoWithheld', 'stateWithholding1099R', 'ksOtherAdditions', 'ksOtherSubtractions', 'ksFthbContribution'];

  /* Income lines the user may allocate by period in the UI. Everything else spreads evenly. */
  var ALLOCATABLE = ['wages', 'pension', 'plan401k', 'iraDist', 'inheritedIraDist', 'rothConversion', 'interest',
    'usTreasuryInterest', 'dividends', 'stGain', 'ltGain', 'otherIncome', 'ssBenefits', 'spouseSsBenefits'];

  function periodOfMonth(month, endMonths) {
    for (var k = 0; k < endMonths.length; k++) if (month <= endMonths[k]) return k;
    return endMonths.length - 1;
  }

  function periodMonths(endMonths) {
    return endMonths.map(function (m, k) { return m - (k ? endMonths[k - 1] : 0); });
  }

  /* Amount of `key` received through the end of period k. */
  function cumulative(inp, key, annual, k, endMonths) {
    if (key === 'rothConversion' && inp.conversionDate) {
      var m = parseInt(inp.conversionDate.slice(5, 7), 10);
      return k >= periodOfMonth(m, endMonths) ? annual : 0;
    }
    var a = inp.alloc && inp.alloc[key];
    if (a && a.mode === 'manual' && Array.isArray(a.amounts)) {
      var s = 0;
      for (var j = 0; j <= k; j++) s += C.num(a.amounts[j]);
      return s;
    }
    return annual * endMonths[k] / 12;
  }

  function annualizedInput(inp, k, endMonths, factor) {
    var o = JSON.parse(JSON.stringify(inp));
    SCALE_KEYS.forEach(function (key) {
      o[key] = cumulative(inp, ALLOCATABLE.indexOf(key) !== -1 ? key : '__even__', inp[key], k, endMonths) * factor;
    });
    // allocatable keys that are scaled with their own allocation
    ALLOCATABLE.forEach(function (key) {
      if (key === 'dividends') return;
      o[key] = cumulative(inp, key, inp[key], k, endMonths) * factor;
    });
    var divAnnual = sum(inp.holdings.map(function (h) { return h.ordinary; }));
    var divRatio = divAnnual > 0 ? cumulative(inp, 'dividends', divAnnual, k, endMonths) / divAnnual : endMonths[k] / 12;
    o.holdings = inp.holdings.map(function (h) {
      return { name: h.name, ordinary: h.ordinary * divRatio * factor, qualified: h.qualified * divRatio * factor,
        capGainDist: h.capGainDist * divRatio * factor, usgoPct: h.usgoPct, treasuryFund: h.treasuryFund };
    });
    o.medicalMiles = inp.medicalMiles.map(function (mi) { return mi * endMonths[k] / 12 * factor; });
    o.ksEst = inp.ksEst; o.fedEst = inp.fedEst;
    return o;
  }

  /* ---- interest over a date range with a rate schedule [[startDate, rate], ...] ---- */
  function interest(amount, a, b, rates, flags) {
    if (amount <= 0 || b <= a) return 0;
    var total = 0;
    for (var i = 0; i < rates.length; i++) {
      var s = C.parseDate(rates[i][0]);
      var e = i + 1 < rates.length ? C.parseDate(rates[i + 1][0]) : Infinity;
      var rate = rates[i][1];
      if (rate === null || rate === undefined) {
        // unannounced rate: fall back to the previous known rate and say so
        for (var j = i - 1; j >= 0; j--) if (rates[j][1] != null) { rate = rates[j][1]; break; }
        if (flags) flags.fallback = true;
      }
      var lo = Math.max(a, s), hi = Math.min(b, e);
      if (hi <= lo || rate == null) continue;
      // split at year boundaries for the 365/366 day count
      var t = lo;
      while (t < hi) {
        var y = new Date(t).getUTCFullYear();
        var yEnd = Date.UTC(y + 1, 0, 1);
        var segEnd = Math.min(hi, yEnd);
        total += amount * rate * C.daysBetween(t, segEnd) / (C.isLeap(y) ? 366 : 365);
        t = segEnd;
      }
    }
    if (b > C.parseDate(rates[rates.length - 1][0]) && flags && rates.length && rates[rates.length - 1][1] != null) {
      // after the last listed change the last rate continues; fine
    }
    return total;
  }

  /* Federal Form 2210 ledger: payments apply to the earliest unpaid installment; each unpaid
   * piece accrues from its due date until paid or the end date. */
  function ledger(required, dueDates, payments, endDate, rates) {
    var due = dueDates.map(C.parseDate);
    var end = C.parseDate(endDate);
    var remaining = required.slice();
    var applied = required.map(function () { return []; });
    var pays = payments.filter(function (p) { return p.amount > 0 && p.t != null; }).sort(function (x, y) { return x.t - y.t; });
    pays.forEach(function (p) {
      var amt = p.amount;
      for (var k = 0; k < remaining.length && amt > 1e-9; k++) {
        if (remaining[k] <= 1e-9) continue;
        var x = Math.min(amt, remaining[k]);
        remaining[k] -= x; amt -= x;
        applied[k].push({ t: p.t, amount: x });
      }
    });
    var flags = {};
    var rows = required.map(function (req, k) {
      var paidByDue = sum(applied[k].filter(function (a) { return a.t <= due[k]; }).map(function (a) { return a.amount; }));
      var pen = 0;
      applied[k].forEach(function (a) { if (a.t > due[k]) pen += interest(a.amount, due[k], Math.min(a.t, end), rates, flags); });
      if (remaining[k] > 1e-9) pen += interest(remaining[k], due[k], end, rates, flags);
      return { period: k + 1, due: dueDates[k], required: req, paidByDue: paidByDue, underpaymentAtDue: pos(req - paidByDue), penalty: pen };
    });
    return { rows: rows, totalPenalty: sum(rows.map(function (r) { return r.penalty; })), rateFallback: !!flags.fallback };
  }

  /* Estimated-tax groups may carry a not-yet-announced (null) rate for a later quarter; that is
   * handled by falling back to the last announced rate. Everything else must be present, and
   * the first rate in the schedule must be known. */
  function needEst(cfg, path, ratesKey, keys) {
    keys.forEach(function (k) { need(cfg, path + '.' + k); });
    need(cfg, path + '.' + ratesKey + '.0');
    return C.get(cfg, path);
  }

  function runChain(aInp, cfg, needKs) {
    var fk = TA.engineFederal.computeFederal(aInp, cfg, { exact: true });
    var out = { fed: fk };
    if (needKs) {
      var route = TA.planner.routing(aInp);
      var mo = route.missouri ? TA.engineMissouri.computeMissouri(aInp, fk, cfg, { exact: true }) : null;
      var kcmoTax = route.kcmo ? aInp.__kcmoCreditable || 0 : 0;
      out.ks = TA.engineKansas.computeKansas(aInp, fk, cfg, { moTax: mo ? mo.moTax : 0, moSourceIncome: mo ? mo.moSourceIncome : 0, kcmoCreditable: kcmoTax }, { exact: true });
    }
    return out;
  }

  function computeEstimated(rawInput, cfg, results) {
    var inp = C.normalizeInput(rawInput);
    var fs = inp.filingStatus;
    var out = { warnings: [] };
    var fed = results.fed, ks = results.ks, mo = results.mo, kcmo = results.kcmo;

    /* ===== Federal ===== */
    var E = needEst(cfg, 'federal.estimatedTax', 'underpaymentRates', ['safeHarborCurrentPct', 'safeHarborPriorPct', 'safeHarborPriorHighPct',
      'highIncomeAgi', 'minimumUnderpayment', 'periodEndMonths', 'annualizationFactors', 'annualizedPcts', 'dueDates', 'penaltyEndDate']);
    var endMonths = E.periodEndMonths, factors = E.annualizationFactors, pcts = E.annualizedPcts;
    var F = { dueDates: E.dueDates, periodEndMonths: endMonths };
    F.currentTax = fed.totalTax;
    F.withholding = fed.payments.withholding;
    F.current90 = E.safeHarborCurrentPct * F.currentTax;
    F.priorKnown = inp.priorFedTax !== null;
    F.priorHigh = inp.priorFedAgi !== null && inp.priorFedAgi > E.highIncomeAgi[fs];
    F.priorPct = F.priorHigh ? E.safeHarborPriorHighPct : E.safeHarborPriorPct;
    F.priorAmount = F.priorKnown ? inp.priorFedTax * F.priorPct : null;
    if (F.priorKnown && F.priorAmount < F.current90) { F.requiredAnnual = F.priorAmount; F.binding = F.priorHigh ? 'prior-110' : 'prior-100'; }
    else { F.requiredAnnual = F.current90; F.binding = 'current-90'; }
    if (!F.priorKnown) out.warnings.push({ level: 'warn', code: 'prior-unknown', message: 'Prior-year federal tax is blank, so only the 90%-of-current-year safe harbor is used. Enter last year\'s total tax (1040 line 24) and AGI to test the prior-year safe harbors.' });
    F.belowMinimum = F.currentTax - F.withholding < E.minimumUnderpayment;

    var conv = inp.rothConversion > 0;
    if (conv && !inp.conversionDate) out.warnings.push({ level: 'warn', code: 'conversion-date', message: 'Give the Roth conversion a date. Without one, annualization spreads it evenly through the year, which hides the point of the annualized method.' });

    F.regularRequired = [0, 1, 2, 3].map(function () { return F.requiredAnnual / 4; });

    var annTax = [], ai = [], req = [], carry = 0, sumReq = 0;
    var needKs = !!ks;
    var aiKs = [];
    for (var k = 0; k < 4; k++) {
      var aInp = annualizedInput(inp, k, endMonths, factors[k]);
      if (kcmo) aInp.__kcmoCreditable = kcmo.creditableTax * endMonths[k] / 12 * factors[k];
      var chain = runChain(aInp, cfg, needKs);
      annTax[k] = chain.fed.totalTax;
      aiKs[k] = chain.ks ? chain.ks.taxAfterCredits : null;
      ai[k] = pos(annTax[k] * pcts[k] - sumReq);
      var reg = F.regularRequired[k] + carry;
      req[k] = Math.min(ai[k], reg);
      carry = reg - req[k];
      sumReq += req[k];
    }
    F.annualizedTax = annTax;
    F.annualizedInstallment = ai;
    F.annualizedRequired = req;

    var due = E.dueDates.map(C.parseDate);
    var payments = [];
    for (var q = 0; q < 4; q++) payments.push({ t: due[q], amount: F.withholding / 4, kind: 'withholding' }); // withholding deemed paid evenly
    inp.fedEst.forEach(function (p, i) { if (p.amount > 0) payments.push({ t: C.parseDate(p.date) || due[i], amount: p.amount, kind: 'estimate', date: p.date || E.dueDates[i] }); });
    F.payments = payments;

    F.regular = ledger(F.regularRequired, E.dueDates, payments, E.penaltyEndDate, E.underpaymentRates);
    F.annualized = ledger(F.annualizedRequired, E.dueDates, payments, E.penaltyEndDate, E.underpaymentRates);
    if (F.belowMinimum) {
      F.regular.totalPenalty = 0; F.annualized.totalPenalty = 0;
      F.noPenaltyReason = 'Total tax minus withholding is under $' + E.minimumUnderpayment + '.';
    }
    if (F.regular.rateFallback || F.annualized.rateFallback) out.warnings.push({ level: 'info', code: 'rate-fallback', message: 'A penalty interest rate for part of the period is not announced yet; the last announced rate is used for those days.' });

    F.penaltyDifference = F.regular.totalPenalty - F.annualized.totalPenalty;
    F.recommend = F.penaltyDifference > 0.5 ? 'annualized' : 'regular';
    F.recommendation = F.penaltyDifference > 0.5
      ? 'Elect the annualized income installment method (Form 2210 Schedule AI): it saves about $' + Math.round(F.penaltyDifference) + ' of penalty.'
      : (F.regular.totalPenalty < 0.5 ? 'No penalty under the regular method; no election needed.' : 'The annualized method does not reduce the penalty here; use the regular method.');

    /* Q4 estimate needed so the 4th installment is not underpaid (annualized method). */
    /* Q4 estimate needed: total required through Q4 less everything paid by the Q4 due date,
     * excluding the Q4 estimate itself (that is what we are solving for). */
    var paidByQ4 = sum(payments.filter(function (p) { return p.t <= due[3]; }).map(function (p) { return p.amount; }));
    var paidExQ4 = paidByQ4 - (inp.fedEst[3].amount > 0 && (C.parseDate(inp.fedEst[3].date) || due[3]) <= due[3] ? inp.fedEst[3].amount : 0);
    F.q4NeededAnnualized = pos(sum(req) - paidExQ4);
    F.q4NeededRegular = pos(F.requiredAnnual - paidExQ4);
    F.balanceWithReturn = F.currentTax - fed.payments.total;
    out.fed = F;

    /* ===== Kansas (K-210, cumulative columns) ===== */
    if (ks) {
      var KE = needEst(cfg, 'kansas.estimatedTax', 'penaltyRates', ['threshold', 'safeHarborCurrentPct', 'safeHarborPriorPct',
        'annualizationFactors', 'annualizedPcts', 'dueDates', 'penaltyEndDate']);
      var K = { dueDates: KE.dueDates };
      K.line1 = ks.taxAfterCredits;
      K.line2 = K.line1 * KE.safeHarborCurrentPct;
      K.priorKnown = inp.priorKsTax !== null;
      K.line3 = K.priorKnown ? inp.priorKsTax * KE.safeHarborPriorPct : null;
      K.line4 = ks.payments.withholding;
      K.requiredAnnual = K.priorKnown ? Math.min(K.line2, K.line3) : K.line2;
      K.binding = K.priorKnown && K.line3 < K.line2 ? 'prior-100' : 'current-90';
      K.belowThreshold = K.line1 - K.line4 < KE.threshold;
      K.estimatesRequired = !K.belowThreshold;
      var kdue = KE.dueDates.map(C.parseDate);
      var kEnd = C.parseDate(KE.penaltyEndDate);
      var flags = {};
      K.rows = [];
      var regTotal = 0, annTotal = 0;
      for (var c = 0; c < 4; c++) {
        var frac = (c + 1) / 4;
        var row = { column: c + 1, due: KE.dueDates[c] };
        row.line5 = K.line4 * frac;
        row.line6 = sum(inp.ksEst.filter(function (p, i) { var t = C.parseDate(p.date) || kdue[i]; return p.amount > 0 && t <= kdue[c]; }).map(function (p) { return p.amount; }));
        row.line8 = row.line5 + row.line6;
        row.line9 = K.requiredAnnual * frac;
        row.annualizedTax = aiKs[c];
        row.line10a = aiKs[c] !== null ? aiKs[c] * KE.annualizedPcts[c] : null;
        row.underRegular = pos(row.line9 - row.line8);
        row.underAnnualized = row.line10a !== null ? pos(Math.min(row.line9, row.line10a) - row.line8) : row.underRegular;
        var segEnd = c < 3 ? kdue[c + 1] : kEnd;
        var factor = interest(1, kdue[c], segEnd, KE.penaltyRates, flags);
        row.penaltyRegular = row.underRegular * factor;
        row.penaltyAnnualized = row.underAnnualized * factor;
        regTotal += row.penaltyRegular; annTotal += row.penaltyAnnualized;
        K.rows.push(row);
      }
      if (K.belowThreshold) { regTotal = 0; annTotal = 0; K.noPenaltyReason = 'Kansas tax after withholding and credits is under $' + KE.threshold + '.'; }
      K.regularPenalty = regTotal;
      K.annualizedPenalty = annTotal;
      K.penaltyDifference = regTotal - annTotal;
      K.recommendation = K.penaltyDifference > 0.5
        ? 'Use Exception 2 (annualized income) on K-210 line 10a: it saves about $' + Math.round(K.penaltyDifference) + '.'
        : (regTotal < 0.5 ? 'No Kansas penalty under the regular installments.' : 'Annualizing does not reduce the Kansas penalty here.');
      K.quarterly = K.requiredAnnual / 4;
      K.balanceWithReturn = ks.balance;
      if (!K.priorKnown) out.warnings.push({ level: 'warn', code: 'ks-prior-unknown', message: 'Prior-year Kansas tax is blank, so only the 90% current-year test is used for K-210.' });
      out.ks = K;
    }

    /* ===== Missouri (display only) ===== */
    if (mo) {
      var ME = need(cfg, 'missouri.estimatedTax');
      var M = {};
      M.tax = mo.moTax;
      M.withholding = mo.withholding;
      M.current90 = M.tax * ME.safeHarborCurrentPct;
      M.prior = inp.priorMoTax !== null ? inp.priorMoTax * ME.safeHarborPriorPct : null;
      M.requiredAnnual = M.prior !== null ? Math.min(M.current90, M.prior) : M.current90;
      M.quarterly = M.requiredAnnual / 4;
      M.netOfWithholding = pos(M.requiredAnnual - M.withholding);
      M.estimatesRequired = M.tax - M.withholding >= ME.threshold;
      out.mo = M;
    }
    return out;
  }

  TA.engineEstimated = { computeEstimated: computeEstimated, annualizedInput: annualizedInput, ledger: ledger, interest: interest, ALLOCATABLE: ALLOCATABLE, periodMonths: periodMonths };
})(typeof globalThis !== 'undefined' ? globalThis : this);
