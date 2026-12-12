/* Kansas City, Missouri earnings tax: RD-109 and RD-109NR for a nonresident. Pure:
 * computeKcmo(input, cfg). The day counts are typed in (RD-109NR lines 1 and 2); this tool does
 * not track or log individual days.
 *
 * Whole days only: RD-109NR line 2 is the number of WHOLE days worked outside the city. A day
 * with any work inside city limits is not one of them. Leave days are in neither number. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var need = C.need;

  function computeKcmo(rawInput, cfg) {
    var inp = C.normalizeInput(rawInput);
    var kc = need(cfg, 'kcmo.rate');
    var warnings = [];
    var wages = inp.localWagesKCMO, withheld = inp.kcmoWithheld;

    var nr = {};
    nr.line1 = inp.kcmoDaysWorked;                    // total days worked everywhere
    nr.line2 = inp.kcmoDaysOutside;                   // whole days worked outside the city
    nr.line3 = nr.line1 > 0 ? nr.line2 / nr.line1 : 0; // percentage outside
    nr.line4 = wages;                                 // wages subject to the earnings tax (W-2 box 18)
    nr.line5 = nr.line4 * nr.line3;                   // nonresident adjustment -> RD-109
    var rd = {};
    rd.taxableWages = wages;
    rd.nonresidentAdjustment = nr.line5;
    rd.netTaxable = rd.taxableWages - rd.nonresidentAdjustment;
    rd.rate = kc.rate;
    rd.taxDue = rd.netTaxable * kc.rate;
    rd.withheld = withheld;
    rd.refund = withheld - rd.taxDue;                 // positive = refund, negative = balance due

    if (nr.line2 > nr.line1) warnings.push({ level: 'error', code: 'kcmo-outside-gt-worked', message: 'Whole days outside the city (' + nr.line2 + ') are more than total days worked (' + nr.line1 + '). Line 2 cannot exceed line 1; the refund below is not usable until this is fixed.' });
    if (wages > 0 && nr.line1 === 0) warnings.push({ level: 'info', code: 'kcmo-no-days', message: 'No day counts entered, so no refund for days outside the city is claimed. All KCMO tax stays paid and goes to the Kansas credit.' });
    if (nr.line1 > kc.standardWorkYear) warnings.push({ level: 'info', code: 'kcmo-over-standard', message: 'Days worked (' + nr.line1 + ') exceed the standard work year of ' + kc.standardWorkYear + '. That is allowed if accurate; be ready to explain it.' });
    if (rd.refund < 0) warnings.push({ level: 'warn', code: 'kcmo-balance-due', message: 'This computes a balance DUE to the city of $' + Math.abs(rd.refund).toFixed(2) + ', not a refund.' });

    return {
      warnings: warnings,
      rd109nr: nr,
      rd109: rd,
      chosen: { rd109nr: nr, rd109: rd },
      creditableTax: Math.max(0, rd.taxDue), // earnings tax actually owed after the refund
      refund: rd.refund,
      rate: kc.rate,
      standardWorkYear: kc.standardWorkYear
    };
  }

  TA.engineKcmo = { computeKcmo: computeKcmo };
})(typeof globalThis !== 'undefined' ? globalThis : this);
