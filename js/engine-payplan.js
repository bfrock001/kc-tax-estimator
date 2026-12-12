/* Payment planner: turns a dated log of dividends received so far into a projected full-year
 * income, runs the full return on it, and says what to pay next toward federal and Kansas
 * estimated tax. Pure: compute(input, cfg, asOfIso). It reuses computeAll and the Form 2210 /
 * K-210 logic in engine-estimated.js; it adds only the dividend projection and "what is next". */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var pos = C.pos, sum = C.sum;

  function holdingKey(name) { return String(name || '').trim().toLowerCase(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function periodOfMonth(month, endMonths) {
    for (var k = 0; k < endMonths.length; k++) if (month <= endMonths[k]) return k;
    return endMonths.length - 1;
  }

  /* ---------- dividend projection ---------- */

  /* Group the log by holding, split what has arrived (dated on or before asOf) from what is
   * already scheduled later in the year, and project the rest of the year by the chosen mode:
   *   pace    received so far scaled to a full year (never below what is already logged)
   *   none    only what is logged; nothing more expected
   *   manual  logged amounts plus the remaining ordinary / qualified totals the user gives */
  function projectDividends(inp, year, asOfT, endMonths) {
    var yDays = C.isLeap(year) ? 366 : 365;
    var yearStart = Date.UTC(year, 0, 1);
    var elapsed = C.clamp(C.daysBetween(yearStart, asOfT) + 1, 1, yDays);
    var mode = inp.divProj.mode;
    var warnings = [];
    var groups = {}, order = [];
    /* a blank qualified amount takes its holding's qualified share */
    var shares = {};
    inp.holdings.forEach(function (h) { var key = holdingKey(h.name); if (key && shares[key] === undefined) shares[key] = h.qualShare; });
    inp.divLog.forEach(function (e) {
      var t = C.parseDate(e.date);
      if (t === null) { if (e.ordinary || e.qualified) warnings.push({ level: 'warn', code: 'div-no-date', message: 'A logged dividend (' + (e.name || 'unnamed') + ') has no date and was left out.' }); return; }
      if (new Date(t).getUTCFullYear() !== year) { warnings.push({ level: 'warn', code: 'div-wrong-year', message: 'A logged dividend dated ' + e.date + ' is not in ' + year + ' and was left out.' }); return; }
      var k = holdingKey(e.name) || '(unnamed)';
      if (!groups[k]) { groups[k] = { key: k, name: e.name || '(unnamed)', recO: 0, recQ: 0, futO: 0, futQ: 0, entries: [] }; order.push(k); }
      var g = groups[k];
      var qualified = e.qualified;
      if (e.qualifiedBlank) {
        var share = shares[holdingKey(e.name)];
        var unknown = share === undefined || share === null;
        qualified = unknown ? 0 : e.ordinary * share;
        if (unknown && e.ordinary) warnings.push({ level: 'warn', code: 'div-log-no-share', message: 'A logged dividend (' + (e.name || 'unnamed') + ', ' + e.date + ') has no qualified amount and no holding to take a percentage from, so it is counted as not qualified.' });
      }
      if (t <= asOfT) { g.recO += e.ordinary; g.recQ += qualified; } else { g.futO += e.ordinary; g.futQ += qualified; }
      g.entries.push({ t: t, ordinary: e.ordinary });
      if (e.qualified > e.ordinary + 0.005) warnings.push({ level: 'error', code: 'div-qualified-gt-ordinary', message: 'A logged dividend (' + (e.name || 'unnamed') + ', ' + e.date + ') has qualified more than ordinary. Qualified is part of ordinary.' });
    });

    var totRecO = sum(order.map(function (k) { return groups[k].recO; }));
    var totRecQ = sum(order.map(function (k) { return groups[k].recQ; }));
    var remO = mode === 'manual' ? inp.divProj.remOrdinary : 0;
    var remQ = mode === 'manual' ? Math.min(inp.divProj.remQualified, remO) : 0;
    if (mode === 'manual' && inp.divProj.remQualified > remO + 0.005) warnings.push({ level: 'warn', code: 'div-rem-qualified', message: 'Expected remaining qualified dividends are more than expected remaining ordinary; qualified was capped at the ordinary amount.' });
    if (mode === 'manual' && remO > 0 && totRecO <= 0) {
      groups['(projected)'] = { key: '(projected)', name: '(projected, no log yet)', recO: 0, recQ: 0, futO: 0, futQ: 0, entries: [] };
      order.push('(projected)');
    }

    var rows = order.map(function (k) {
      var g = groups[k];
      var knownO = g.recO + g.futO, knownQ = g.recQ + g.futQ;
      var annO = knownO, annQ = knownQ;
      if (mode === 'pace') {
        annO = Math.max(g.recO * yDays / elapsed, knownO);
        annQ = Math.max(g.recQ * yDays / elapsed, knownQ);
      } else if (mode === 'manual') {
        annO = knownO + (totRecO > 0 ? remO * g.recO / totRecO : remO);
        annQ = knownQ + (totRecQ > 0 ? remQ * g.recQ / totRecQ : (totRecO > 0 ? 0 : remQ));
      }
      annQ = Math.min(annQ, annO);
      return { key: g.key, name: g.name, receivedOrdinary: g.recO, receivedQualified: g.recQ, scheduledOrdinary: g.futO, scheduledQualified: g.futQ,
        annualOrdinary: annO, annualQualified: annQ, extraOrdinary: pos(annO - knownO), entries: g.entries };
    });
    return { mode: mode, elapsedDays: elapsed, yearDays: yDays, rows: rows, warnings: warnings };
  }

  /* Ordinary dividends by estimated-tax period: logged amounts on their dates, the projected
   * extra spread over the months still ahead, and holdings without a log spread evenly. */
  function periodAmounts(proj, otherHoldingsAnnual, endMonths, asOfT, year) {
    var months = endMonths.map(function (m, k) { return m - (k ? endMonths[k - 1] : 0); });
    var amounts = endMonths.map(function () { return 0; });
    var asOfMonth = asOfT < Date.UTC(year, 0, 1) ? 0 : (asOfT > Date.UTC(year, 11, 31) ? 12 : new Date(asOfT).getUTCMonth() + 1);
    var cur = periodOfMonth(Math.max(asOfMonth, 1), endMonths);
    var weights = endMonths.map(function (m, k) {
      if (k < cur) return 0;
      return k === cur ? pos(m - asOfMonth) : months[k];
    });
    var wTotal = sum(weights);
    proj.rows.forEach(function (r) {
      r.entries.forEach(function (e) { amounts[periodOfMonth(new Date(e.t).getUTCMonth() + 1, endMonths)] += e.ordinary; });
      weights.forEach(function (w, k) {
        amounts[k] += r.extraOrdinary * (wTotal > 0 ? w / wTotal : (k === endMonths.length - 1 ? 1 : 0));
      });
    });
    months.forEach(function (n, k) { amounts[k] += otherHoldingsAnnual * n / 12; });
    return amounts;
  }

  /* ---------- the plan ---------- */

  function compute(rawInput, cfg, asOfIso) {
    var inp = C.normalizeInput(rawInput);
    var year = cfg.year;
    var asOfT = C.parseDate(asOfIso);
    if (asOfT === null) throw new Error('As-of date is required (YYYY-MM-DD).');
    var ec = C.need(cfg, 'federal.estimatedTax');
    var endMonths = ec.periodEndMonths;
    var out = { year: year, asOf: asOfIso, warnings: [] };

    /* the log matches payments to holdings by name, so simple totals cannot use it */
    var simple = inp.divEntry === 'simple';
    var proj = projectDividends(simple ? Object.assign({}, inp, { divLog: [], divProj: { mode: 'none' } }) : inp, year, asOfT, endMonths);
    out.warnings = out.warnings.concat(proj.warnings);
    if (simple && inp.divLog.length) out.warnings.push({ level: 'warn', code: 'div-log-simple-mode', message: 'The dividend log is not used while dividends are entered as simple totals. Choose "By holding" on the Income tab to project from the log.' });

    /* holdings for the projected run: logged names replace the matching holding's amounts */
    var holdings = inp.holdings.map(function (h) { return Object.assign({}, h); });
    var logged = {};
    proj.rows.forEach(function (r) {
      var idx = -1;
      holdings.forEach(function (h, i) { if (idx < 0 && holdingKey(h.name) === r.key) idx = i; });
      if (idx >= 0) { holdings[idx].ordinary = r.annualOrdinary; holdings[idx].qualified = r.annualQualified; }
      else holdings.push({ name: r.name, ordinary: r.annualOrdinary, qualified: r.annualQualified, capGainDist: 0, usgoPct: 0, treasuryFund: false });
      logged[r.key] = true;
    });
    var otherAnnual = sum(inp.holdings.filter(function (h) { return !logged[holdingKey(h.name)]; }).map(function (h) { return h.ordinary; }));
    var amounts = periodAmounts(proj, otherAnnual, endMonths, asOfT, year);

    var p = clone(inp);
    p.holdings = holdings;
    p.paysEstimates = true;
    p.alloc = Object.assign({}, p.alloc, { dividends: { mode: 'manual', amounts: amounts } });
    var res = TA.planner.computeAll(p, cfg, { exact: true });
    if (!res.fed || !res.est) { out.missing = res.missing; return out; }
    out.warnings = out.warnings.concat(res.warnings || []);

    out.dividends = {
      mode: proj.mode, elapsedDays: proj.elapsedDays, yearDays: proj.yearDays, rows: proj.rows.map(function (r) { var o = Object.assign({}, r); delete o.entries; return o; }),
      receivedOrdinary: sum(proj.rows.map(function (r) { return r.receivedOrdinary; })), receivedQualified: sum(proj.rows.map(function (r) { return r.receivedQualified; })),
      scheduledOrdinary: sum(proj.rows.map(function (r) { return r.scheduledOrdinary; })),
      annualOrdinary: sum(holdings.map(function (h) { return h.ordinary; })), annualQualified: sum(holdings.map(function (h) { return h.qualified; })),
      periodAmounts: amounts
    };
    out.agi = res.fed.agi;
    out.afterYearEnd = asOfT > Date.UTC(year, 11, 31);

    /* ----- federal ----- */
    var F = res.est.fed;
    var due = F.dueDates.map(C.parseDate);
    var kNext = null;
    for (var i = 0; i < due.length; i++) if (due[i] >= asOfT) { kNext = i; break; }
    var estPays = F.payments.filter(function (x) { return x.kind === 'estimate'; });
    var fed = { projectedTax: F.currentTax, withholding: F.withholding, requiredAnnual: F.requiredAnnual, binding: F.binding, recommend: F.recommend,
      penaltyRegular: F.regular.totalPenalty, penaltyAnnualized: F.annualized.totalPenalty, noPenaltyReason: F.noPenaltyReason || null, rows: [] };
    var cumAnn = 0;
    for (var k = 0; k < due.length; k++) {
      cumAnn += F.annualizedRequired[k];
      var cumReg = F.requiredAnnual * (k + 1) / 4;
      var paid = F.withholding * (k + 1) / 4 + sum(estPays.filter(function (x) { return x.t <= due[k]; }).map(function (x) { return x.amount; }));
      fed.rows.push({ due: F.dueDates[k], past: due[k] < asOfT, requiredRegular: cumReg, requiredAnnualized: cumAnn, paid: paid,
        shortRegular: pos(cumReg - paid), shortAnnualized: pos(cumAnn - paid) });
    }
    fed.estimatesPaid = sum(estPays.map(function (x) { return x.amount; }));
    fed.coverAll = pos(F.currentTax - F.withholding - fed.estimatesPaid);
    fed.nextDue = kNext === null ? null : F.dueDates[kNext];
    fed.next = kNext === null ? null : fed.rows[kNext];
    fed.nextPayment = kNext === null ? null : (F.recommend === 'annualized' ? fed.next.shortAnnualized : fed.next.shortRegular);
    out.fed = fed;

    /* ----- Kansas ----- */
    if (res.est.ks && res.ks) {
      var K = res.est.ks;
      var kdue = K.dueDates.map(C.parseDate);
      var kn = null;
      for (var j = 0; j < kdue.length; j++) if (kdue[j] >= asOfT) { kn = j; break; }
      var ksEstPaid = sum(p.ksEst.map(function (x) { return x.amount; }));
      var ks = { projectedTax: K.line1, withholding: K.line4, requiredAnnual: K.requiredAnnual, binding: K.binding, estimatesRequired: K.estimatesRequired,
        noPenaltyReason: K.noPenaltyReason || null, penaltyRegular: K.regularPenalty, penaltyAnnualized: K.annualizedPenalty,
        recommend: K.penaltyDifference > 0.5 ? 'annualized' : 'regular', rows: [] };
      K.rows.forEach(function (row, c) {
        ks.rows.push({ due: row.due, past: kdue[c] < asOfT, requiredRegular: row.line9, requiredAnnualized: row.line10a === null ? row.line9 : Math.min(row.line9, row.line10a),
          paid: row.line8, shortRegular: row.underRegular, shortAnnualized: row.underAnnualized });
      });
      ks.estimatesPaid = ksEstPaid;
      ks.coverAll = pos(res.ks.balance);
      ks.nextDue = kn === null ? null : K.dueDates[kn];
      ks.next = kn === null ? null : ks.rows[kn];
      ks.nextPayment = kn === null ? null : (K.estimatesRequired ? (ks.recommend === 'annualized' ? ks.next.shortAnnualized : ks.next.shortRegular) : 0);
      out.ks = ks;

      /* Paying the Kansas balance before December 31 adds it to this year's SALT deduction. */
      if (!out.afterYearEnd && p.saltIncomeTaxMode !== 'manual') {
        var autoSalt = res.fed.itemized.salt.stateLocalIncome;
        var q = clone(p);
        q.saltIncomeTaxMode = 'manual';
        q.stateLocalIncomeTaxManual = Math.max(autoSalt, K.line1);
        var r2 = TA.planner.computeAll(q, cfg, { exact: true, skipEstimated: true });
        out.saltTip = { counted: autoSalt, extraPayment: pos(K.line1 - autoSalt), federalSaving: pos(res.fed.totalTax - r2.fed.totalTax),
          deductionBefore: res.fed.itemized.salt.deduction, deductionAfter: r2.fed.itemized.salt.deduction, itemizesAfter: r2.fed.itemizes, cap: res.fed.itemized.salt.cap };
      }
    }
    if (!proj.rows.length && inp.divProj.mode !== 'manual') out.warnings.push({ level: 'info', code: 'div-log-empty', message: 'No dividends are logged, so income is exactly what you entered on the Income tab.' });
    return out;
  }

  TA.enginePayplan = { compute: compute, projectDividends: projectDividends, periodAmounts: periodAmounts };
})(typeof globalThis !== 'undefined' ? globalThis : this);
