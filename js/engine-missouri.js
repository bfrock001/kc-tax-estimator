/* Missouri MO-1040 nonresident engine with MO-A and MO-NRI. Pure:
 * computeMissouri(input, fed, cfg, opts). Runs BEFORE Kansas: Missouri keeps the tax on
 * Missouri-source wages; the relief appears on the Kansas return as a credit, not as a
 * Missouri refund. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var need = C.need, pos = C.pos;

  function computeMissouri(rawInput, fed, cfg, opts) {
    opts = opts || {};
    var inp = C.normalizeInput(rawInput);
    var fs = inp.filingStatus;
    var exact = !!opts.exact;
    var warnings = [];
    var r = { warnings: warnings };

    /* NOTE: Missouri uses the same bracket thresholds for EVERY filing status. That is the law
     * (RSMo 143.011), not a bug: the chart below is not keyed by filing status on purpose. */
    var chart = need(cfg, 'missouri.brackets.chart');
    var mods = need(cfg, 'missouri.modifications');

    r.fedAgi = fed.agi;

    /* MO-A modifications. */
    var add = {};
    add.nonMoMuni = pos(inp.taxExemptNonKS + inp.taxExemptKS - inp.taxExemptMoIssuers);
    add.total = add.nonMoMuni;
    r.additions = add;

    var sub = {};
    sub.usgo = TA.engineKansas.usgoAmount(inp).total;
    sub.socialSecurity = fed.ssTaxable * mods.socialSecuritySubtractPct;
    sub.capitalGain = pos(fed.capitalGain) * mods.capitalGainSubtractPct;
    sub.total = sub.usgo + sub.socialSecurity + sub.capitalGain;
    r.subtractions = sub;

    r.moAgi = r.fedAgi + add.total - sub.total;

    /* Federal income tax deduction: percentage by Missouri AGI, capped per return. */
    var ftd = need(cfg, 'missouri.federalTaxDeduction');
    var pct = 0;
    ftd.tiers.forEach(function (t) { if (r.moAgi >= t[0]) pct = t[1]; });
    r.federalTax = fed.incomeTax;
    r.federalTaxPct = pct;
    r.federalTaxDeduction = Math.min(ftd.cap[fs], r.federalTax * pct);

    /* Standard deduction mirrors federal for the filing status, with age-65 add-ons. */
    var ppl = C.people(inp, cfg.year);
    var std = {};
    std.base = need(cfg, 'missouri.standardDeduction.' + fs);
    std.count65 = ppl.filter(function (p) { return p.age !== null && p.age >= 65; }).length;
    std.add65 = std.count65 ? std.count65 * need(cfg, 'missouri.age65Additional.' + fs) : 0;
    std.total = std.base + std.add65;
    r.standard = std;
    if (fed.itemizes) warnings.push({ level: 'warn', code: 'mo-itemized', message: 'The federal return itemizes. Missouri itemized deductions are not modeled; the Missouri standard deduction is used.' });

    r.taxableIncome = pos(r.moAgi - r.federalTaxDeduction - std.total);
    r.taxAsResident = C.chartTax(r.taxableIncome, chart);
    if (!exact) r.taxAsResident = C.roundDollar(r.taxAsResident);

    /* MO-NRI: Missouri-source income / Missouri AGI, rounded to a whole percent, max 100%. */
    var nr = need(cfg, 'missouri.nonresident');
    r.moSourceIncome = inp.moWages;
    var rawPct = r.moAgi > 0 ? r.moSourceIncome / r.moAgi : 0;
    r.incomePctUnrounded = rawPct;
    r.incomePct = Math.min(1, Math.round(rawPct * 100) / 100);
    r.moTax = r.taxAsResident * r.incomePct;
    if (!exact) r.moTax = C.roundDollar(r.moTax);
    r.mustFile = r.moSourceIncome > nr.filingThreshold;

    r.withholding = inp.moWithholding;
    r.balance = r.moTax - r.withholding;

    r.lines = [
      { form: 'MO-1040 line 1', label: 'Federal adjusted gross income', value: r.fedAgi },
      { form: 'MO-A Part 1', label: 'Addition: non-Missouri municipal interest', value: add.nonMoMuni },
      { form: 'MO-A Part 1', label: 'Subtraction: U.S. Government obligation interest', value: sub.usgo },
      { form: 'MO-A Part 1', label: 'Subtraction: Social Security', value: sub.socialSecurity },
      { form: 'MO-A Part 1', label: 'Subtraction: capital gain', value: sub.capitalGain },
      { form: 'MO-1040 line 6', label: 'Missouri adjusted gross income', value: r.moAgi },
      { form: 'MO-1040 line 13', label: 'Federal income tax deduction (' + Math.round(pct * 100) + '%)', value: r.federalTaxDeduction },
      { form: 'MO-1040 line 14', label: 'Missouri standard deduction', value: std.total },
      { form: 'MO-1040 line 29', label: 'Missouri taxable income', value: r.taxableIncome },
      { form: 'MO-1040 line 30', label: 'Tax as if a Missouri resident', value: r.taxAsResident },
      { form: 'MO-NRI line 3 / MO-1040 line 32', label: 'Missouri income percentage', value: r.incomePct, pct: true },
      { form: 'MO-1040 line 33', label: 'Missouri tax owed', value: r.moTax },
      { form: 'MO-1040 line 36', label: 'Missouri withholding', value: r.withholding },
      { form: '', label: r.balance >= 0 ? 'Missouri balance due' : 'Missouri refund', value: Math.abs(r.balance) }
    ];
    return r;
  }

  TA.engineMissouri = { computeMissouri: computeMissouri };
})(typeof globalThis !== 'undefined' ? globalThis : this);
