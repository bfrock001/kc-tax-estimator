/* Federal Form 1040 engine. Pure function: computeFederal(input, cfg, opts) -> result.
 * Every intermediate value is named in the result so tests can assert each step and the UI
 * can tie each figure to a form line. No tax constants here: all come from cfg.federal. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  var need = C.need, pos = C.pos, sum = C.sum;

  function computeFederal(rawInput, cfg, opts) {
    opts = opts || {};
    var inp = C.normalizeInput(rawInput);
    var year = cfg.year;
    var fs = inp.filingStatus;
    var exact = !!opts.exact;
    var warnings = [];
    var r = { year: year, filingStatus: fs, exact: exact, warnings: warnings };

    var brackets = need(cfg, 'federal.ordinaryBrackets.' + fs);
    var cgBrackets = need(cfg, 'federal.capitalGainsBrackets.' + fs);
    var table = exact ? null : C.get(cfg, 'federal.taxTable');
    if (table && C.tables && C.tables.hasNullDeep(table)) table = null;

    var ppl = C.people(inp, year);
    r.people = ppl;

    /* ---- Step 1: ordinary income lines ---- */
    var h = inp.holdings;
    r.ordinaryDividends = sum(h.map(function (x) { return x.ordinary; }));
    r.qualifiedDividendsEntered = sum(h.map(function (x) { return x.qualified; }));
    r.capGainDistributions = sum(h.map(function (x) { return x.capGainDist; }));
    if (r.qualifiedDividendsEntered > r.ordinaryDividends + 0.005) {
      warnings.push({ level: 'error', code: 'qualified-gt-ordinary', message: 'Qualified dividends (1099-DIV box 1b) are larger than ordinary dividends (box 1a). Box 1b is part of box 1a, never more. Only the ordinary amount is treated as qualified.' });
    }
    if (inp.divEntry === 'simple' && inp.divUsgo > inp.divOrdinary + 0.005) {
      warnings.push({ level: 'error', code: 'usgo-gt-ordinary', message: 'The U.S. government obligations amount is larger than ordinary dividends. It is part of box 1a, so only the ordinary amount is subtracted for state tax.' });
    }
    h.forEach(function (x) {
      if (x.qualPctOver) warnings.push({ level: 'error', code: 'qualified-pct-over-100', message: (x.name || 'A holding') + ': the qualified percentage is over 100. It is counted as all qualified. Check whether the figure is a dollar amount.' });
      if (x.qualified > x.ordinary + 0.005) warnings.push({ level: 'error', code: 'qualified-gt-ordinary-holding', message: (x.name || 'A holding') + ': qualified dividends exceed ordinary dividends.' });
      if (x.treasuryFund && x.qualified > 0) warnings.push({ level: 'error', code: 'treasury-fund-qualified', message: (x.name || 'A Treasury fund') + ' is marked as a Treasury fund but has qualified dividends. Treasury interest passed through a fund (SGOV and similar) is an ordinary dividend, not qualified. Check 1099-DIV box 1b.' });
    });
    r.qualifiedDividends = Math.min(r.qualifiedDividendsEntered, r.ordinaryDividends);
    var overReit = h.filter(function (x) { return x.reit > x.ordinary + 0.005; });
    overReit.forEach(function (x) { warnings.push({ level: 'error', code: 'reit-gt-ordinary', message: (x.name || 'A holding') + ': REIT (199A) dividends exceed ordinary dividends. Box 5 is part of box 1a.' }); });
    if (!overReit.length && inp.section199aDividends > r.ordinaryDividends + 0.005) warnings.push({ level: 'error', code: 'reit-gt-ordinary', message: 'REIT (199A) dividends exceed ordinary dividends. Box 5 is part of box 1a.' });

    r.wages = inp.wages;
    r.taxableInterest = inp.interest + inp.usTreasuryInterest;
    r.taxExemptInterest = inp.taxExemptNonKS + inp.taxExemptKS;

    /* Form 8606 pro-rata: own traditional IRAs only. Inherited IRAs are excluded from the
     * denominator by law and carry no basis of the taxpayer's own. 401(k) is not on 8606. */
    var f = {};
    f.basis = inp.iraBasis;
    f.yearEndBalance = inp.iraYearEndBalance;
    f.distributions = inp.iraDist;
    f.conversions = inp.rothConversion;
    var denom = f.yearEndBalance + f.distributions + f.conversions;
    f.ratio = f.basis > 0 && denom > 0 ? Math.min(1, f.basis / denom) : 0;
    f.nontaxableConversion = f.conversions * f.ratio;
    f.taxableConversion = f.conversions - f.nontaxableConversion;
    f.nontaxableDistribution = f.distributions * f.ratio;
    f.taxableDistribution = f.distributions - f.nontaxableDistribution;
    f.remainingBasis = Math.max(0, f.basis - f.nontaxableConversion - f.nontaxableDistribution);
    f.applies = f.basis > 0;
    if (f.basis > 0 && f.yearEndBalance === 0 && (f.distributions + f.conversions) > 0) {
      warnings.push({ level: 'warn', code: '8606-no-balance', message: 'You entered IRA basis but no December 31 balance of your own traditional IRAs. Form 8606 needs that balance; leaving it at zero overstates the tax-free share.' });
    }
    r.form8606 = f;

    if (inp.rothConversion > 0 && inp.iraYearEndBalance === 0 && inp.iraDist === 0 && inp.inheritedIraBalance > 0) {
      warnings.push({ level: 'warn', code: 'conversion-inherited-only', message: 'A Roth conversion is entered, but the only traditional IRA balance shown is an inherited IRA. A non-spouse beneficiary cannot convert an inherited IRA to a Roth. If the conversion comes from your own IRA, enter its December 31 balance to clear this.' });
    }

    r.iraGross = inp.iraDist + inp.inheritedIraDist + inp.rothConversion;
    r.iraTaxable = f.taxableDistribution + f.taxableConversion + inp.inheritedIraDist;
    r.pensionTaxable = inp.pension + inp.plan401k;
    r.otherIncome = inp.otherIncome;

    /* ---- Step 2: Schedule D netting with carryovers ---- */
    var d = {};
    d.stGain = inp.stGain;
    d.ltGain = inp.ltGain;
    d.capGainDistributions = r.capGainDistributions;
    d.stCarryoverIn = Math.abs(inp.stCarryover);
    d.ltCarryoverIn = Math.abs(inp.ltCarryover);
    d.netST = d.stGain - d.stCarryoverIn;                         // Schedule D line 7
    d.netLT = d.ltGain + d.capGainDistributions - d.ltCarryoverIn; // Schedule D line 15
    d.net = d.netST + d.netLT;                                     // Schedule D line 16
    var lossLimit = need(cfg, 'federal.capitalLoss.annualLimit.' + fs);
    d.lossLimit = lossLimit;
    d.allowedLoss = d.net < 0 ? Math.min(lossLimit, -d.net) : 0;   // Schedule D line 21
    d.line7 = d.net >= 0 ? d.net : -d.allowedLoss;                 // 1040 line 7
    /* Net capital gain eligible for preferential rates: net LT gain reduced by any net ST loss. */
    d.netCapitalGain = d.netLT > 0 && d.net > 0 ? Math.min(d.netLT, d.net) : 0;
    r.scheduleD = d;
    r.capitalGain = d.line7;

    /* ---- Step 3: adjustments (needed before Social Security; Pub 915 worksheet line 6) ---- */
    var hsa = {};
    var you = ppl[0];
    var hsaCfg = need(cfg, 'federal.hsa');
    var months = C.clamp(Math.round(inp.hsaMonths || 12), 0, 12);
    var cov = inp.hsaCoverage === 'family' ? 'family' : 'self';
    hsa.baseLimit = hsaCfg.limit[cov];
    hsa.months = months;
    /* One account per spouse who has an HSA. Each account carries its own 55+ catch-up. With
     * family coverage the spouses share one family limit (Form 8889 line 3 and the instructions
     * for lines 5 and 6): the base can be split any way they agree, so the test is the combined
     * total plus each account's own cap. With separate self-only plans each account is tested alone. */
    var hasSpouseHsa = fs === 'mfj' && !!inp.spouseHasHsa;
    var accounts = [{ who: 'you', person: you, payroll: inp.hsaPayroll, direct: inp.hsaDirect }];
    if (hasSpouseHsa) accounts.push({ who: 'spouse', person: ppl[1], payroll: inp.spouseHsaPayroll, direct: inp.spouseHsaDirect });
    accounts.forEach(function (a) {
      a.catchUp = a.person && a.person.age !== null && a.person.age >= hsaCfg.catchUpAge ? hsaCfg.catchUp : 0;
      a.cap = (hsa.baseLimit + a.catchUp) * months / 12;
      a.total = a.payroll + a.direct;
      a.deductible = Math.max(0, Math.min(a.direct, a.cap - a.payroll));
      a.over = Math.max(0, a.total - a.cap);
    });
    hsa.accounts = accounts.map(function (a) { return { who: a.who, catchUp: a.catchUp, cap: a.cap, payroll: a.payroll, direct: a.direct, deductible: a.deductible, over: a.over }; });
    hsa.shared = hasSpouseHsa && cov === 'family';
    hsa.catchUp = accounts[0].catchUp;
    hsa.payroll = sum(accounts.map(function (a) { return a.payroll; }));
    hsa.direct = sum(accounts.map(function (a) { return a.direct; }));
    var overSum = sum(accounts.map(function (a) { return a.over; }));
    if (hsa.shared) {
      hsa.limit = (hsa.baseLimit + sum(accounts.map(function (a) { return a.catchUp; }))) * months / 12;
      hsa.deductible = Math.min(sum(accounts.map(function (a) { return a.deductible; })), Math.max(0, hsa.limit - hsa.payroll));
      hsa.excess = Math.max(overSum, hsa.direct + hsa.payroll - hsa.limit);
    } else {
      hsa.limit = sum(accounts.map(function (a) { return a.cap; }));
      hsa.deductible = sum(accounts.map(function (a) { return a.deductible; }));
      hsa.excess = overSum;
    }
    accounts.forEach(function (a) {
      if (a.payroll > 0 && a.direct > 0) {
        warnings.push({ level: 'error', code: 'hsa-double-dip', message: 'STOP: ' + (a.who === 'you' ? 'you show' : 'your spouse shows') + ' HSA contributions through payroll (W-2 box 12, code W) AND a deductible HSA contribution. Payroll contributions are already excluded from W-2 box 1; entering them again here deducts them twice. Only enter money deposited outside of payroll.' });
      }
      if (a.person && a.person.age !== null && a.person.age >= 65 && a.total > 0 && months === 12) {
        warnings.push({ level: 'warn', code: 'hsa-medicare', message: (a.who === 'you' ? 'You are' : 'Your spouse is') + ' 65 or older and shows a full year of HSA eligibility. Once enrolled in Medicare (including Part A, which can be backdated up to six months when claiming Social Security), contributions are not allowed. Set the months HSA-eligible.' });
      }
    });
    if (hsa.excess > 0) {
      var ages = accounts.map(function (a) { return a.person && a.person.age !== null ? a.person.age : '?'; }).join(' and ');
      warnings.push({ level: 'error', code: 'hsa-over-limit', message: 'HSA contributions total $' + Math.round(hsa.direct + hsa.payroll) + ', above the $' + Math.round(hsa.limit) + (hsa.shared ? ' combined family limit for the two of you' : ' limit') + (hsa.shared ? ', ' : ' for ' + cov + ' coverage, ') + months + ' month(s), age ' + ages + '. Only the amount within the limit is deducted; the excess is subject to a 6% excise tax unless withdrawn.' });
    }
    r.hsa = hsa;
    r.adjustments = hsa.deductible + inp.otherAdjustments;

    /* ---- Steps 4-5: Social Security taxability worksheet (1040 instructions) ---- */
    var ss = need(cfg, 'federal.socialSecurity');
    var w = {};
    w.l1 = inp.ssBenefits + (fs === 'mfj' ? inp.spouseSsBenefits : 0);
    w.l2 = w.l1 * ss.tier1Rate;
    w.l3 = r.wages + r.taxableInterest + r.ordinaryDividends + r.iraTaxable + r.pensionTaxable + r.capitalGain + r.otherIncome;
    w.l4 = r.taxExemptInterest;               // the most-missed interaction: tax-exempt interest counts
    w.l5 = w.l2 + w.l3 + w.l4;                // provisional income before adjustments
    w.l6 = r.adjustments;
    w.l7 = pos(w.l5 - w.l6);                  // provisional income
    w.l8 = ss.base1[fs];
    w.l9 = pos(w.l7 - w.l8);
    w.l10 = ss.base2[fs] - ss.base1[fs];
    w.l11 = pos(w.l9 - w.l10);
    w.l12 = Math.min(w.l9, w.l10);
    w.l13 = w.l12 * ss.tier1Rate;
    w.l14 = Math.min(w.l2, w.l13);
    w.l15 = w.l11 * ss.tier2Rate;
    w.l16 = w.l14 + w.l15;
    w.l17 = w.l1 * ss.tier2Rate;
    w.l18 = w.l1 > 0 && w.l7 > w.l8 ? Math.min(w.l16, w.l17) : 0;
    w.provisionalIncome = w.l7;
    r.ssWorksheet = w;
    r.ssGross = w.l1;
    r.ssTaxable = w.l18;

    /* ---- Step 5: total income and AGI ---- */
    r.totalIncome = r.wages + r.taxableInterest + r.ordinaryDividends + r.iraTaxable + r.pensionTaxable + r.ssTaxable + r.capitalGain + r.otherIncome;
    r.agi = r.totalIncome - r.adjustments;

    /* ---- Step 6: separate MAGIs; never reuse one for another ---- */
    r.magiSenior = r.agi;                        // no foreign exclusions modeled
    r.magiNiit = r.agi;
    r.magiIrmaa = r.agi + r.taxExemptInterest;   // AGI + tax-exempt interest

    /* ---- Step 7: standard deduction ---- */
    var sd = {};
    sd.base = need(cfg, 'federal.standardDeduction.' + fs);
    sd.count65 = ppl.filter(function (p) { return p.age !== null && p.age >= 65; }).length;
    sd.perPerson65 = sd.count65 ? need(cfg, 'federal.age65Additional.' + fs) : 0;
    sd.add65 = sd.count65 * sd.perPerson65;
    sd.total = sd.base + sd.add65;
    r.standard = sd;

    /* ---- Step 8: itemized deductions ---- */
    var it = {};
    var med = {};
    /* Only constants actually used are required: mileage rates only when miles are entered,
     * long-term care caps only when LTC premiums are entered. */
    var medCfg = { floorPct: need(cfg, 'federal.medical.floorPct') };
    var anyMiles = inp.medicalMiles.some(function (m) { return m > 0; });
    var mileRates = anyMiles ? need(cfg, 'federal.medical.mileageRates') : [];
    med.mileage = sum(mileRates.map(function (row, i) { return (inp.medicalMiles[i] || 0) * row[1]; }));
    var ltcCaps = (inp.ltcPremiumsYou > 0 || inp.ltcPremiumsSpouse > 0) ? need(cfg, 'federal.medical.ltcAgeCaps') : [];
    var ltcCap = function (age) {
      if (age === null || !ltcCaps.length) return 0;
      for (var i = 0; i < ltcCaps.length; i++) if (age <= ltcCaps[i][0]) return ltcCaps[i][1];
      return ltcCaps[ltcCaps.length - 1][1];
    };
    med.ltcYou = Math.min(inp.ltcPremiumsYou, ltcCap(ppl[0].age));
    med.ltcSpouse = fs === 'mfj' ? Math.min(inp.ltcPremiumsSpouse, ltcCap(ppl[1] ? ppl[1].age : null)) : 0;
    med.healthPremiums = inp.healthPremiums;
    med.medicarePremiums = inp.medicarePremiums;
    med.dentalVision = inp.dentalVision;
    med.prescriptions = inp.prescriptions;
    med.doctorOther = inp.doctorOther;
    med.total = med.healthPremiums + med.medicarePremiums + med.ltcYou + med.ltcSpouse + med.dentalVision + med.prescriptions + med.doctorOther + med.mileage;
    med.floorPct = medCfg.floorPct;
    med.floor = r.agi * med.floorPct;
    med.deduction = pos(med.total - med.floor);
    med.clearedFloor = med.total > med.floor;
    it.medical = med;

    var salt = {};
    var sc = need(cfg, 'federal.saltCap');
    var stateLocalAuto = inp.ksWithholding + inp.moWithholding + inp.kcmoWithheld + inp.stateWithholding1099R +
      sum(inp.ksEst.filter(function (p) { return p.date && p.date.slice(0, 4) === String(year); }).map(function (p) { return p.amount; })) +
      inp.saltPriorYearPaid;
    salt.stateLocalIncome = inp.saltIncomeTaxMode === 'manual' ? inp.stateLocalIncomeTaxManual : stateLocalAuto;
    salt.stateLocalIncomeMode = inp.saltIncomeTaxMode === 'manual' ? 'manual' : 'auto';
    salt.realEstate = inp.realEstateTax;
    salt.personalProperty = inp.personalPropertyTax;
    salt.total = salt.stateLocalIncome + salt.realEstate + salt.personalProperty;
    salt.capBase = sc.cap[fs];
    salt.cap = Math.max(sc.floor[fs], salt.capBase - sc.phaseOutRate * pos(r.agi - sc.phaseOutStart[fs]));
    salt.deduction = Math.min(salt.total, salt.cap);
    it.salt = salt;

    it.mortgage = inp.mortgageInterest + inp.mortgageInsurance;

    var ch = {};
    var cc = need(cfg, 'federal.charitable');
    ch.cash = inp.charityCash;
    ch.nonCash = inp.charityNonCash;
    ch.cashAllowed = Math.min(ch.cash, r.agi * cc.agiLimitCashPct);
    ch.nonCashAllowed = Math.min(ch.nonCash, r.agi * cc.agiLimitNonCashPct, pos(r.agi * cc.agiLimitCashPct - ch.cashAllowed));
    ch.limited = pos(ch.cashAllowed + ch.nonCashAllowed);
    ch.carryforward = ch.cash + ch.nonCash - ch.limited;
    ch.floorPct = cc.itemizerFloorPct;
    ch.floor = r.agi * ch.floorPct;
    ch.deduction = pos(ch.limited - ch.floor);
    if (ch.carryforward > 0.5) warnings.push({ level: 'warn', code: 'charity-agi-limit', message: 'Charitable gifts exceed the AGI percentage limits; $' + Math.round(ch.carryforward) + ' would carry forward (carryforward tracking is not modeled).' });
    if (ch.nonCash > cc.nonCashWarn8283 && !inp.ack8283) warnings.push({ level: 'warn', code: 'form-8283', message: 'Non-cash gifts above $' + cc.nonCashWarn8283 + ' require Form 8283 Section A. Confirm you will file it (tick the acknowledgment).' });
    if (ch.nonCash > cc.nonCashWarnAppraisal) warnings.push({ level: 'warn', code: 'appraisal', message: 'Non-cash gifts of similar items above $' + cc.nonCashWarnAppraisal + ' generally need a qualified appraisal and Form 8283 Section B.' });
    it.charity = ch;

    it.total = med.deduction + salt.deduction + it.mortgage + ch.deduction;
    r.itemized = it;

    /* ---- Step 9: larger of standard or itemized, automatically ---- */
    /* The non-itemizer cash-gift deduction is allowed only with the standard deduction, so it counts
     * on the standard side of the comparison. */
    var nonItemCap = cc.nonItemizer[fs] || 0;
    var nonItemAvailable = Math.min(ch.cash, nonItemCap);
    r.itemizes = it.total > sd.total + nonItemAvailable;
    r.deduction = r.itemizes ? it.total : sd.total;
    r.deductionMargin = it.total - sd.total - nonItemAvailable;

    /* ---- Step 10: senior deduction (Schedule 1-A), per qualifying person ---- */
    var sen = { perPerson: [], total: 0 };
    var senCfg = C.get(cfg, 'federal.seniorDeduction');
    if (senCfg) {
      var qualifiers = ppl.filter(function (p) { return p.age !== null && p.age >= senCfg.qualifyingAge; });
      if (qualifiers.length) {
        need(cfg, 'federal.seniorDeduction');
        var excess = pos(r.magiSenior - senCfg.phaseOutStart[fs]);
        sen.phaseOutStart = senCfg.phaseOutStart[fs];
        sen.excess = excess;
        sen.reductionPerPerson = senCfg.phaseOutRate * excess;
        sen.perPerson = qualifiers.map(function (p) { return { who: p.who, amount: pos(senCfg.amountPerPerson - sen.reductionPerPerson) }; });
        sen.total = sum(sen.perPerson.map(function (x) { return x.amount; }));
        sen.maxTotal = senCfg.amountPerPerson * qualifiers.length;
        sen.fullyPhasedOutAt = sen.phaseOutStart + senCfg.amountPerPerson / senCfg.phaseOutRate;
      }
    }
    r.senior = sen;

    /* ---- Step 11: non-itemizer charitable deduction (cash only) ---- */
    r.nonItemizerCharity = !r.itemizes ? nonItemAvailable : 0;

    /* ---- Step 12: taxable income ---- */
    r.taxableIncomeBeforeQbi = r.agi - (r.deduction + sen.total + r.nonItemizerCharity);

    /* ---- Step 12a: qualified business income deduction on REIT dividends (Form 8995) ----
     * Only 1099-DIV box 5 is modeled. The component is the rate times the dividends; the cap is the
     * rate times taxable income before this deduction, less net capital gain plus qualified dividends.
     * REIT dividends carry no wage or property limit, so the income thresholds do not matter here. */
    var qbi = { reitDividends: pos(inp.section199aDividends), component: 0, limitBase: 0, limit: 0, deduction: 0 };
    if (qbi.reitDividends > 0) {
      var qc = need(cfg, 'federal.qbi');
      qbi.component = qc.rate * qbi.reitDividends;
      qbi.netCapitalGainPlusQd = r.qualifiedDividends + d.netCapitalGain;
      qbi.limitBase = pos(r.taxableIncomeBeforeQbi - qbi.netCapitalGainPlusQd);
      qbi.limit = qc.rate * qbi.limitBase;
      qbi.deduction = Math.min(qbi.component, qbi.limit);
      if (!exact) qbi.deduction = C.roundDollar(qbi.deduction);
    }
    r.qbi = qbi;

    r.totalDeductions = r.deduction + sen.total + r.nonItemizerCharity + qbi.deduction;
    r.taxableIncomeUnfloored = r.agi - r.totalDeductions;
    r.taxableIncome = pos(r.taxableIncomeUnfloored);

    /* Capital loss carryover worksheet (Schedule D instructions), now that taxable income is known. */
    (function () {
      var l1 = r.taxableIncomeUnfloored, l2 = d.allowedLoss, l3 = pos(l1 + l2), l4 = Math.min(l2, l3);
      var stLoss = d.netST < 0 ? -d.netST : 0, ltGain = d.netLT > 0 ? d.netLT : 0;
      d.stCarryoverOut = stLoss > 0 ? pos(stLoss - (l4 + ltGain)) : 0;
      var ltLoss = d.netLT < 0 ? -d.netLT : 0, stGain = d.netST > 0 ? d.netST : 0;
      d.ltCarryoverOut = ltLoss > 0 ? pos(ltLoss - (stGain + pos(l4 - stLoss))) : 0;
      d.carryoverOut = d.stCarryoverOut + d.ltCarryoverOut;
    })();

    /* ---- Step 13: split ordinary and preferential ---- */
    r.preferentialIncome = Math.min(r.taxableIncome, r.qualifiedDividends + d.netCapitalGain);
    r.ordinaryTaxable = r.taxableIncome - r.preferentialIncome;

    /* ---- Steps 14-15: tax; preferential income stacks on top of ordinary ---- */
    var regTax = function (x) { return C.bracketTax(x, brackets); };
    var T = function (x) { return table ? C.tableTax(x, regTax, table) : regTax(x); };
    var t = {};
    t.ordinaryTax = T(r.ordinaryTaxable);
    var pref = r.preferentialIncome, ord = r.ordinaryTaxable, ti = r.taxableIncome;
    var top0 = cgBrackets[1][0], top15 = cgBrackets[2][0];
    t.pref0 = Math.min(pref, pos(Math.min(ti, top0) - ord));
    t.pref15 = Math.min(pref - t.pref0, pos(Math.min(ti, top15) - Math.max(ord, top0)));
    t.pref20 = pref - t.pref0 - t.pref15;
    t.rate15 = cgBrackets[1][1];
    t.rate20 = cgBrackets[2][1];
    t.prefTax = t.pref15 * t.rate15 + t.pref20 * t.rate20;
    t.worksheetTax = t.ordinaryTax + t.prefTax;
    t.regularTaxOnAll = T(ti);
    t.method = pref > 0 ? 'Qualified Dividends and Capital Gain Tax Worksheet' : (table && ti < table.maxIncome ? 'Tax Table' : 'Tax Computation Worksheet');
    t.incomeTax = pref > 0 ? Math.min(t.worksheetTax, t.regularTaxOnAll) : t.regularTaxOnAll;
    if (!exact) t.incomeTax = C.roundDollar(t.incomeTax);
    r.tax = t;
    r.incomeTax = t.incomeTax;
    r.ordinaryBracket = C.bracketAt(r.ordinaryTaxable, brackets);
    r.cg0Ceiling = top0;

    /* ---- Step 16: NIIT (Form 8960) ---- */
    var n = {};
    var nc = need(cfg, 'federal.niit');
    n.investmentIncome = pos(r.taxableInterest + r.ordinaryDividends + r.capitalGain);   // Form 8960 line 8
    /* Line 9b: the share of the state income tax actually deducted on Schedule A that is allocable to
     * investment income (reasonable method: investment income / AGI). Zero when taking the standard
     * deduction. When the SALT cap bites, only the deducted fraction counts (IRC 164(b)(6)).
     * Real estate tax is left out, as on the filed return; that is the cautious direction. */
    n.stateTaxAllocable = 0;
    if (r.itemizes && it.salt.total > 0 && r.agi > 0) {
      n.stateTaxAllocable = it.salt.stateLocalIncome * (it.salt.deduction / it.salt.total) * Math.min(1, n.investmentIncome / r.agi);
    }
    n.nii = pos(n.investmentIncome - n.stateTaxAllocable);                                // line 12
    n.magi = r.magiNiit;
    n.threshold = nc.threshold[fs];
    n.excess = pos(n.magi - n.threshold);
    n.base = Math.min(n.nii, n.excess);
    n.rate = nc.rate;
    n.tax = n.base * n.rate;
    if (!exact) n.tax = C.roundDollar(n.tax);
    r.niit = n;

    /* ---- Step 16a: foreign tax credit (Schedule 3 line 1, Form 1116) ---- */
    var ftc = { paid: pos(inp.foreignTaxPaid), directLimit: null, direct: false, foreignIncome: pos(inp.foreignSourceIncome), limit: null, credit: 0 };
    if (ftc.paid > 0) {
      var fc = need(cfg, 'federal.foreignTaxCredit');
      ftc.directLimit = fc.directLimit[fs];
      ftc.direct = ftc.paid <= ftc.directLimit;
      if (ftc.direct) {
        ftc.credit = Math.min(ftc.paid, r.incomeTax);
      } else if (ftc.foreignIncome > 0) {
        /* Form 1116 line 18: taxable income without the Schedule 1-A deductions or this credit's own effect. */
        ftc.base = pos(r.agi - r.deduction - qbi.deduction);
        ftc.ratio = ftc.base > 0 ? Math.min(1, ftc.foreignIncome / ftc.base) : 0;
        ftc.limit = r.incomeTax * ftc.ratio;
        ftc.credit = Math.min(ftc.paid, ftc.limit, r.incomeTax);
        warnings.push({ level: 'info', code: 'ftc-form-1116', message: 'Foreign tax of $' + Math.round(ftc.paid) + ' is above the $' + Math.round(ftc.directLimit) + ' limit for claiming the credit without Form 1116, so Form 1116 is needed. The credit here is capped by tax times foreign-source income over taxable income; the qualified-dividend rate adjustment is not applied.' });
      } else {
        ftc.credit = Math.min(ftc.paid, r.incomeTax);
        warnings.push({ level: 'warn', code: 'ftc-limit-unchecked', message: 'Foreign tax of $' + Math.round(ftc.paid) + ' is above the $' + Math.round(ftc.directLimit) + ' limit for claiming the credit without Form 1116. Enter the foreign-source income from your broker\'s foreign tax summary so the Form 1116 limit can be checked; until then the whole amount is treated as creditable.' });
      }
    }
    r.foreignTax = ftc;
    r.credits = ftc.credit;
    r.taxAfterCredits = pos(r.incomeTax - r.credits);

    /* ---- Step 17: total tax and balance ---- */
    r.totalTax = r.taxAfterCredits + n.tax;
    var pay = {};
    pay.withholdingW2 = inp.fedWithholdingW2;
    pay.withholding1099R = inp.fedWithholding1099R;
    pay.withholding = pay.withholdingW2 + pay.withholding1099R;
    pay.estimated = sum(inp.fedEst.map(function (p) { return p.amount; }));
    pay.total = pay.withholding + pay.estimated;
    r.payments = pay;
    r.balance = r.totalTax - pay.total; // positive = owe, negative = refund

    if (r.itemizes) {
      var top = brackets[brackets.length - 1][0];
      if (r.taxableIncome > top) warnings.push({ level: 'info', code: 'itemized-limit-37', message: 'Taxable income is in the top bracket; the 2026+ limitation on the value of itemized deductions for top-bracket filers is not modeled.' });
    }

    r.lines = buildLines(r, cfg);
    return r;
  }

  function buildLines(r, cfg) {
    var L = (cfg.federal && cfg.federal.formLines) || {};
    function line(key, label, value) { return { key: key, form: L[key] || '', label: label, value: value }; }
    return [
      line('wages', 'Wages, salaries, tips', r.wages),
      line('taxExemptInterest', 'Tax-exempt interest', r.taxExemptInterest),
      line('taxableInterest', 'Taxable interest', r.taxableInterest),
      line('qualifiedDividends', 'Qualified dividends', r.qualifiedDividends),
      line('ordinaryDividends', 'Ordinary dividends', r.ordinaryDividends),
      line('iraGross', 'IRA distributions (gross, incl. conversion and inherited)', r.iraGross),
      line('iraTaxable', 'IRA distributions, taxable amount', r.iraTaxable),
      line('pensionTaxable', 'Pensions and annuities (incl. 401k), taxable', r.pensionTaxable),
      line('ssGross', 'Social Security benefits', r.ssGross),
      line('ssTaxable', 'Social Security, taxable amount', r.ssTaxable),
      line('capitalGain', 'Capital gain or (loss)', r.capitalGain),
      line('otherIncome', 'Other income', r.otherIncome),
      line('totalIncome', 'Total income', r.totalIncome),
      line('adjustments', 'Adjustments to income (HSA, other)', r.adjustments),
      line('agi', 'Adjusted gross income', r.agi),
      line('deduction', (r.itemizes ? 'Itemized deductions (Schedule A)' : 'Standard deduction'), r.deduction),
      line('seniorDeduction', 'Senior deduction (Schedule 1-A)', r.senior.total),
      line('nonItemizerCharity', 'Charitable deduction for non-itemizers', r.nonItemizerCharity),
      line('qbiDeduction', 'Qualified business income deduction (REIT dividends)', r.qbi.deduction),
      line('totalDeductions', 'Total deductions', r.totalDeductions),
      line('taxableIncome', 'Taxable income', r.taxableIncome),
      line('incomeTax', 'Tax', r.incomeTax),
      line('foreignTaxCredit', 'Foreign tax credit', r.credits),
      line('taxAfterCredits', 'Tax after credits', r.taxAfterCredits),
      line('niit', 'Net investment income tax', r.niit.tax),
      line('totalTax', 'Total tax', r.totalTax),
      line('withholding', 'Federal income tax withheld', r.payments.withholding),
      line('estimatedPayments', 'Estimated tax payments', r.payments.estimated),
      line('balance', r.balance >= 0 ? 'Amount you owe' : 'Refund', Math.abs(r.balance))
    ];
  }

  TA.engineFederal = { computeFederal: computeFederal };
})(typeof globalThis !== 'undefined' ? globalThis : this);
