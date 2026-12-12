/* Kansas K-40 resident engine. Pure: computeKansas(input, fed, cfg, ctx, opts).
 * ctx = { moTax, moSourceIncome, kcmoCreditable } from the Missouri and KCMO engines, which run
 * first. Kansas is the resident return and takes the credit for tax paid to the other state.
 *
 * KDOR, 2026 Income Tax Booklet, K-40 line 13: "The amount of income tax paid to another state
 * includes tax paid to that state and to any local political subdivision." So the KCMO earnings
 * tax actually paid (not refunded) is part of the credit, together with Missouri state tax. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var need = C.need, pos = C.pos, sum = C.sum;

  function usgoAmount(inp) {
    var direct = inp.usTreasuryInterest;
    var funds = sum(inp.holdings.map(function (h) { return h.ordinary * h.usgoPct / 100; }));
    return { direct: direct, funds: funds, total: direct + funds };
  }

  function computeKansas(rawInput, fed, cfg, ctx, opts) {
    opts = opts || {};
    ctx = ctx || {};
    var inp = C.normalizeInput(rawInput);
    var fs = inp.filingStatus;
    var exact = !!opts.exact;
    var warnings = [];
    var K = cfg.kansas;
    var r = { warnings: warnings, labels: need(cfg, 'kansas.scheduleSLabels') };

    var brackets = need(cfg, 'kansas.brackets.' + fs);
    var table = exact ? null : C.get(cfg, 'kansas.taxTable');
    if (table && TA.tables && TA.tables.hasNullDeep(table)) table = null;

    /* Line 1: federal AGI. */
    r.fedAgi = fed.agi;

    /* Schedule S Part A modifications (labels from config; KDOR renumbers lines yearly). */
    var add = {};
    add.muniAddback = inp.taxExemptNonKS;       // non-Kansas state and municipal bond interest
    add.other = inp.ksOtherAdditions;
    add.total = add.muniAddback + add.other;
    r.additions = add;

    var sub = {};
    var ssPct = need(cfg, 'kansas.modifications.socialSecuritySubtractPct');
    sub.socialSecurity = fed.ssTaxable * ssPct;  // Kansas exempts Social Security included in federal AGI
    var u = usgoAmount(inp);
    sub.usgoDirect = u.direct;                   // U.S. savings bonds, T-bills (1099-INT box 3)
    sub.usgoFunds = u.funds;                     // fund dividends x published USGO percentage
    sub.usgo = u.total;
    /* First-time home buyer savings account (Schedule FHBS): contributions, up to the annual limit. */
    sub.homeBuyerEntered = inp.ksFthbContribution;
    sub.homeBuyer = 0;
    if (inp.ksFthbContribution > 0) {
      var fhbs = need(cfg, 'kansas.firstTimeHomeBuyer.annualLimit.' + fs);
      sub.homeBuyerLimit = fhbs;
      sub.homeBuyer = Math.min(inp.ksFthbContribution, fhbs);
      if (inp.ksFthbContribution > fhbs) warnings.push({ level: 'warn', code: 'ks-fthb-over-limit', message: 'First-time home buyer account contributions of $' + Math.round(inp.ksFthbContribution) + ' are above the Kansas annual limit of $' + Math.round(fhbs) + ' for this filing status. Only $' + Math.round(fhbs) + ' is subtracted.' });
    }
    sub.other = inp.ksOtherSubtractions;
    sub.total = sub.socialSecurity + sub.usgo + sub.homeBuyer + sub.other;
    r.subtractions = sub;

    r.modificationNet = add.total - sub.total;   // K-40 line 2
    r.kagi = r.fedAgi + r.modificationNet;       // K-40 line 3

    /* Line 4: deduction. Kansas may itemize even when federal took the standard deduction. */
    var ppl = C.people(inp, cfg.year);
    var std = {};
    std.base = need(cfg, 'kansas.standardDeduction.' + fs);
    std.count65 = ppl.filter(function (p) { return p.age !== null && p.age >= 65; }).length;
    std.add65 = std.count65 ? std.count65 * need(cfg, 'kansas.age65Additional.' + fs) : 0;
    std.total = std.base + std.add65;
    r.standard = std;

    var ic = need(cfg, 'kansas.itemized');
    var it = {};
    it.medicalTotal = fed.itemized.medical.total;
    it.medicalFloor = fed.agi * ic.medicalFloorPct;
    it.medical = pos(it.medicalTotal - it.medicalFloor);                 // Schedule A line 4
    it.taxes = inp.realEstateTax + inp.personalPropertyTax;             // line 7: no income taxes, no cap
    it.interest = inp.mortgageInterest + inp.mortgageInsurance;          // line 9
    it.charity = pos(fed.itemized.charity.limited - fed.agi * ic.charitableFloorPct); // line 13
    it.total = it.medical + it.taxes + it.interest + it.charity;         // line 14
    r.itemized = it;

    r.itemizes = it.total > std.total;
    r.deduction = r.itemizes ? it.total : std.total;
    r.itemizedBenefit = it.total - std.total;
    r.decoupled = r.itemizes && !fed.itemizes;

    /* Line 5: exemption allowance. */
    r.exemption = need(cfg, 'kansas.exemptions.' + fs);

    /* Line 7: taxable income; line 8: tax. */
    r.taxableIncome = pos(r.kagi - r.deduction - r.exemption);
    var taxFn = function (x) { return C.bracketTax(x, brackets); };
    r.tax = table ? C.tableTax(r.taxableIncome, taxFn, table) : taxFn(r.taxableIncome);
    if (!exact) r.tax = C.roundDollar(r.tax);
    r.marginalRate = C.bracketRate(r.taxableIncome, brackets);
    r.totalTax = r.tax;                           // line 12

    /* Line 13: credit for taxes paid to other states (Worksheet for Residents). */
    var cr = {};
    var includesLocal = need(cfg, 'kansas.otherStateCredit').includesLocalTax;
    cr.moTax = ctx.moTax || 0;
    cr.kcmoTax = includesLocal ? (ctx.kcmoCreditable || 0) : 0;
    cr.paid = cr.moTax + cr.kcmoTax;                                     // worksheet line 1
    cr.ksTax = r.totalTax;                                               // line 2
    cr.otherStateIncome = Math.min(ctx.moSourceIncome || 0, Math.max(0, r.kagi)); // line 3
    cr.kagi = r.kagi;                                                    // line 4
    cr.pct = r.kagi > 0 ? Math.min(1, cr.otherStateIncome / r.kagi) : 0; // line 5
    cr.maxCredit = cr.ksTax * cr.pct;                                    // line 6
    cr.credit = Math.min(cr.paid, cr.maxCredit);                         // line 7 -> K-40 line 13
    cr.limited = cr.paid > cr.maxCredit;
    if (!exact) cr.credit = C.roundDollar(cr.credit);
    r.credit = cr;

    r.taxAfterCredits = pos(r.totalTax - cr.credit);                     // line 18

    var pay = {};
    pay.withholding = inp.ksWithholding + inp.stateWithholding1099R;
    pay.estimated = sum(inp.ksEst.map(function (p) { return p.amount; }));
    pay.total = pay.withholding + pay.estimated;
    r.payments = pay;
    r.balance = r.taxAfterCredits - pay.total;

    if (r.decoupled) {
      warnings.push({ level: 'info', code: 'ks-decoupled', message: 'Kansas itemizes ($' + Math.round(it.total) + ') while the federal return takes the standard deduction. Kansas allows this; it lowers Kansas taxable income by $' + Math.round(r.itemizedBenefit) + ' compared with the Kansas standard deduction.' });
    }
    r.lines = [
      { form: 'K-40 line 1', label: 'Federal adjusted gross income', value: r.fedAgi },
      { form: r.labels.muniAddback, label: 'Addition: non-Kansas municipal interest', value: add.muniAddback },
      { form: r.labels.otherAdditions, label: 'Other additions', value: add.other },
      { form: r.labels.socialSecurity, label: 'Subtraction: Social Security in federal AGI', value: sub.socialSecurity },
      { form: r.labels.usgo, label: 'Subtraction: U.S. Government obligation interest', value: sub.usgo },
      { form: 'Schedule FHBS', label: 'Subtraction: first-time home buyer savings account contributions', value: sub.homeBuyer },
      { form: r.labels.otherSubtractions, label: 'Other subtractions', value: sub.other },
      { form: 'K-40 line 2', label: 'Net modifications from Schedule S', value: r.modificationNet },
      { form: 'K-40 line 3', label: 'Kansas adjusted gross income', value: r.kagi },
      { form: 'K-40 line 4', label: r.itemizes ? 'Kansas itemized deductions (Schedule A)' : 'Kansas standard deduction', value: r.deduction },
      { form: 'K-40 line 5', label: 'Exemption allowance', value: r.exemption },
      { form: 'K-40 line 7', label: 'Taxable income', value: r.taxableIncome },
      { form: 'K-40 line 8', label: 'Tax', value: r.tax },
      { form: 'K-40 line 13', label: 'Credit for taxes paid to other states (incl. local)', value: cr.credit },
      { form: 'K-40 line 18', label: 'Total tax balance', value: r.taxAfterCredits },
      { form: 'K-40 lines 19-20', label: 'Kansas withholding and estimated payments', value: pay.total },
      { form: '', label: r.balance >= 0 ? 'Kansas balance due' : 'Kansas refund', value: Math.abs(r.balance) }
    ];
    return r;
  }

  TA.engineKansas = { computeKansas: computeKansas, usgoAmount: usgoAmount };
})(typeof globalThis !== 'undefined' ? globalThis : this);
