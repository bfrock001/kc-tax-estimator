/* Results tab (line-by-line federal, Missouri, Kansas) and Estimated taxes tab. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  TA.tabs = TA.tabs || {};

  function linesTable(api, lines, opts) {
    var h = api.h, fmt = api.fmt;
    opts = opts || {};
    return h('table', { class: 'lines' },
      h('thead', null, h('tr', null, h('th', null, 'Form line'), h('th', null, 'Item'), h('th', { class: 'v' }, 'Amount'))),
      h('tbody', null, lines.map(function (l) {
        return h('tr', { class: l.strong ? 'strong' : null }, h('td', { class: 'form' }, l.form || ''), h('td', null, l.label),
          h('td', { class: 'v' }, l.pct ? fmt.pct(l.value, 0) : fmt.money(l.value, opts.cents)));
      })));
  }

  function kv(api, rows, cents) {
    var h = api.h, fmt = api.fmt;
    return h('table', { class: 'kv' }, h('tbody', null, rows.filter(Boolean).map(function (r) {
      var v = r[1];
      var shown = typeof v === 'number' ? (r[2] === 'pct' ? fmt.pct(v, r[3] == null ? 1 : r[3]) : r[2] === 'num' ? fmt.num(v) : fmt.money(v, cents || r[2] === 'cents')) : (v === true ? 'Yes' : v === false ? 'No' : (v == null ? '—' : String(v)));
      return h('tr', null, h('th', null, r[0]), h('td', { class: 'v' }, shown));
    })));
  }

  function warningsBlock(api, r) {
    var h = api.h;
    var list = (r.warnings || []).slice();
    (r.missing || []).forEach(function (m) { list.unshift({ level: 'error', source: m.engine, message: 'Missing tax constant ' + m.path + ' — this return was not computed. Fill it on the Tax tables tab.' }); });
    if (!list.length) return h('div', { id: 'warnings', class: 'alert ok small' }, 'No warnings.');
    var order = { error: 0, warn: 1, info: 2 };
    list.sort(function (a, b) { return order[a.level] - order[b.level]; });
    return h('div', { id: 'warnings', class: 'warnings' }, list.map(function (w) {
      return h('div', { class: 'alert ' + (w.level === 'error' ? 'error' : w.level === 'warn' ? 'warn' : 'info') + ' small' }, h('strong', null, (w.source ? w.source + ': ' : '')), w.message);
    }));
  }

  TA.tabs.results = {
    title: 'Results',
    render: function (el, api) {
      var h = api.h, fmt = api.fmt, r = api.state.result, inp = api.state.input;
      el.appendChild(h('h2', null, 'Results for ' + api.state.year));
      if (!r || !r.fed) { el.appendChild(warningsBlock(api, r || {})); return; }
      var f = r.fed;
      if (r.route.unsupported) el.appendChild(h('div', { class: 'alert warn' }, 'State returns are not computed: only a Kansas resident (working in Kansas, Missouri, or not working) is supported. Federal results below are complete.'));
      if (r.mo && r.ks) el.appendChild(h('div', { class: 'alert info order' }, h('strong', null, 'Order of operations. '),
        'Missouri is computed first as the nonresident return. Kansas is computed second as the resident return and takes a credit for tax paid to Missouri on K-40 line 13. Missouri keeps the tax on Missouri-source wages — the relief appears on the Kansas return, not as a Missouri refund. Because the Kansas rate is higher than the Missouri rate, expect the credit to absorb all Missouri tax and still leave a Kansas balance.'));

      var t = r.totals;
      el.appendChild(h('div', { class: 'cards' },
        card('Federal tax', fmt.money(t.federal), f.balance >= 0 ? 'Owe ' + fmt.money(f.balance) : 'Refund ' + fmt.money(-f.balance)),
        r.mo ? card('Missouri tax', fmt.money(t.missouri), r.mo.balance >= 0 ? 'Owe ' + fmt.money(r.mo.balance) : 'Refund ' + fmt.money(-r.mo.balance)) : null,
        r.kcmo ? card('KCMO earnings tax', fmt.money(Math.max(0, r.kcmo.chosen.rd109.taxDue), true), r.kcmo.refund >= 0 ? 'Refund ' + fmt.money(r.kcmo.refund, true) : 'Owe ' + fmt.money(-r.kcmo.refund, true)) : null,
        r.ks ? card('Kansas tax', fmt.money(t.kansas), r.ks.balance >= 0 ? 'Owe ' + fmt.money(r.ks.balance) : 'Refund ' + fmt.money(-r.ks.balance)) : null,
        card('Total tax', fmt.money(t.total), 'Effective ' + fmt.pct(t.effectiveOnAgi) + ' of AGI')));
      function card(title, big, sub) { return h('div', { class: 'stat' }, h('div', { class: 'stat-title' }, title), h('div', { class: 'stat-big' }, big), h('div', { class: 'stat-sub' }, sub)); }

      el.appendChild(h('h3', null, 'Checks'));
      el.appendChild(warningsBlock(api, r));

      /* Federal */
      var fedCard = h('div', { class: 'card' }, h('h3', null, 'Federal Form 1040'), linesTable(api, f.lines));
      var det = function (title, content) { return h('details', { class: 'detail' }, h('summary', null, title), content); };
      var w = f.ssWorksheet;
      if (f.ssGross > 0) fedCard.appendChild(det('Social Security Benefits Worksheet', kv(api, [
        ['Line 1: benefits', w.l1], ['Line 2: half of benefits', w.l2], ['Line 3: other income', w.l3], ['Line 4: tax-exempt interest', w.l4],
        ['Line 6: adjustments', w.l6], ['Line 7: provisional income', w.l7], ['Line 8: base amount', w.l8], ['Line 9', w.l9], ['Line 10', w.l10],
        ['Line 11', w.l11], ['Line 14', w.l14], ['Line 15', w.l15], ['Line 18: taxable benefits', w.l18]])));
      var d = f.scheduleD;
      if (d.stGain || d.ltGain || d.capGainDistributions || d.stCarryoverIn || d.ltCarryoverIn) fedCard.appendChild(det('Schedule D and loss carryover', kv(api, [
        ['Net short-term (line 7)', d.netST], ['Net long-term incl. distributions (line 15)', d.netLT], ['Net gain or loss (line 16)', d.net],
        d.net < 0 ? ['Loss allowed this year (line 21)', -d.allowedLoss] : null, ['Net capital gain taxed at preferential rates', d.netCapitalGain],
        ['Short-term loss carried to next year', d.stCarryoverOut], ['Long-term loss carried to next year', d.ltCarryoverOut]])));
      if (f.qbi.reitDividends > 0 || f.foreignTax.paid > 0) fedCard.appendChild(det('QBI deduction and foreign tax credit', kv(api, [
        f.qbi.reitDividends > 0 ? ['REIT dividends (Form 8995 line 6)', f.qbi.reitDividends] : null,
        f.qbi.reitDividends > 0 ? ['QBI component (line 9)', f.qbi.component] : null,
        f.qbi.reitDividends > 0 ? ['Cap: taxable income less qualified dividends and gains (line 14)', f.qbi.limit] : null,
        f.qbi.reitDividends > 0 ? ['QBI deduction (1040 line 13a)', f.qbi.deduction] : null,
        f.foreignTax.paid > 0 ? ['Foreign tax paid', f.foreignTax.paid] : null,
        f.foreignTax.paid > 0 ? ['Claimed without Form 1116', f.foreignTax.direct] : null,
        f.foreignTax.limit !== null && f.foreignTax.paid > 0 ? ['Form 1116 limit', f.foreignTax.limit] : null,
        f.foreignTax.paid > 0 ? ['Foreign tax credit (Schedule 3 line 1)', f.credits] : null,
        f.credits > 0 ? ['Tax after credits (1040 line 22)', f.taxAfterCredits] : null], true)));
      if (f.form8606.applies) fedCard.appendChild(det('Form 8606 (pro-rata basis)', kv(api, [
        ['Basis', f.form8606.basis], ['Dec 31 balance', f.form8606.yearEndBalance], ['Distributions', f.form8606.distributions], ['Conversions', f.form8606.conversions],
        ['Nontaxable share', f.form8606.ratio, 'pct', 3], ['Taxable conversion', f.form8606.taxableConversion], ['Taxable distributions', f.form8606.taxableDistribution],
        ['Basis carried forward', f.form8606.remainingBasis]])));
      var it = f.itemized;
      fedCard.appendChild(det('Deductions: standard ' + fmt.money(f.standard.total) + ' vs itemized ' + fmt.money(it.total) + (f.itemizes ? ' (itemizing)' : ''), kv(api, [
        ['Standard deduction', f.standard.base], f.standard.add65 ? ['Age-65 additional (' + f.standard.count65 + ')', f.standard.add65] : null,
        ['Medical total', it.medical.total], ['Medical floor (' + fmt.pct(it.medical.floorPct) + ' of AGI)', it.medical.floor], ['Medical deduction', it.medical.deduction],
        ['State and local income tax (' + it.salt.stateLocalIncomeMode + ')', it.salt.stateLocalIncome], ['Real estate tax', it.salt.realEstate], ['Personal property tax', it.salt.personalProperty],
        ['SALT cap after phase-out', it.salt.cap], ['SALT deduction', it.salt.deduction], ['Mortgage interest and insurance', it.mortgage],
        ['Charity within AGI limits', it.charity.limited], ['Charity floor', it.charity.floor], ['Charity deduction (itemized)', it.charity.deduction],
        ['Itemized total', it.total], ['Itemized minus standard', f.deductionMargin]])));
      if (f.senior.perPerson.length) fedCard.appendChild(det('Senior deduction (Schedule 1-A)', kv(api, [
        ['MAGI', f.magiSenior], ['Phase-out starts at', f.senior.phaseOutStart], ['Reduction per person', f.senior.reductionPerPerson],
        ['Deduction', f.senior.total], ['Fully phased out at MAGI', f.senior.fullyPhasedOutAt]])));
      fedCard.appendChild(det('Tax computation: ' + f.tax.method, kv(api, [
        ['Ordinary taxable income', f.ordinaryTaxable], ['Qualified dividends + net capital gain', f.preferentialIncome], ['Tax on ordinary income', f.tax.ordinaryTax],
        ['Preferential income at 0%', f.tax.pref0], ['…at ' + fmt.pct(f.tax.rate15, 0), f.tax.pref15], ['…at ' + fmt.pct(f.tax.rate20, 0), f.tax.pref20],
        ['Tax on preferential income', f.tax.prefTax], ['Ordinary bracket', fmt.pct(f.ordinaryBracket.rate, 0)], ['Income tax', f.incomeTax]])));
      if (f.niit.excess > 0) fedCard.appendChild(det('Net investment income tax (Form 8960)', kv(api, [
        ['Investment income (line 8)', f.niit.investmentIncome], ['Less state income tax allocable (line 9b)', f.niit.stateTaxAllocable],
        ['Net investment income', f.niit.nii], ['MAGI', f.niit.magi], ['Threshold', f.niit.threshold], ['Lesser of NII or excess', f.niit.base], ['NIIT', f.niit.tax]])));
      fedCard.appendChild(det('MAGI figures (each threshold uses its own)', kv(api, [
        ['Senior deduction MAGI', f.magiSenior], ['NIIT MAGI', f.magiNiit], ['IRMAA MAGI (AGI + tax-exempt interest)', f.magiIrmaa]])));
      el.appendChild(fedCard);

      if (r.mo) {
        var mo = h('div', { class: 'card' }, h('h3', null, 'Missouri MO-1040 nonresident (with MO-A and MO-NRI)'), linesTable(api, r.mo.lines));
        mo.appendChild(h('p', { class: 'muted small' }, 'Missouri uses the same tax brackets for every filing status — that is the law, not an error. Income percentage ' + fmt.pct(r.mo.incomePctUnrounded, 2) + ' rounds to ' + fmt.pct(r.mo.incomePct, 0) + '. ' + (r.mo.mustFile ? 'You must file: Missouri-source income is over the filing threshold.' : 'Missouri-source income is under the filing threshold.')));
        el.appendChild(mo);
      }
      if (r.ks) {
        var ks = h('div', { class: 'card' }, h('h3', null, 'Kansas K-40 resident'), linesTable(api, r.ks.lines));
        ks.appendChild(det('Kansas Schedule A vs standard', kv(api, [
          ['Standard deduction', r.ks.standard.total], ['Medical over ' + fmt.pct(C.get(api.cfg(), 'kansas.itemized.medicalFloorPct')) + ' of federal AGI', r.ks.itemized.medical],
          ['Real estate and personal property tax (no cap)', r.ks.itemized.taxes], ['Mortgage interest', r.ks.itemized.interest], ['Charitable gifts', r.ks.itemized.charity],
          ['Kansas itemized total', r.ks.itemized.total], ['Kansas uses', r.ks.itemizes ? 'Itemized' : 'Standard']])));
        if (r.mo || r.kcmo) {
          var cr = r.ks.credit;
          ks.appendChild(det('Credit for taxes paid to other states (worksheet)', h('div', null, kv(api, [
            ['Missouri tax', cr.moTax], ['KCMO earnings tax not refunded (passed in from the KCMO tab)', cr.kcmoTax], ['Line 1: total paid to other states', cr.paid],
            ['Line 2: Kansas tax', cr.ksTax], ['Line 3: Missouri-source income', cr.otherStateIncome], ['Line 4: Kansas AGI', cr.kagi], ['Line 5: percentage', cr.pct, 'pct', 2],
            ['Line 6: maximum credit', cr.maxCredit], ['Credit (K-40 line 13)', cr.credit]]),
            r.kcmo ? h('p', { class: 'muted small' }, 'The unrefunded KCMO earnings tax (' + fmt.money(cr.kcmoTax, true) + ') was carried into this credit automatically: KDOR counts tax paid to a local political subdivision as tax paid to another state.') : null)));
        }
        el.appendChild(ks);
      }
    }
  };

  /* ---------- Estimated taxes ---------- */
  TA.tabs.estimated = {
    title: 'Estimated taxes',
    render: function (el, api) {
      var h = api.h, fmt = api.fmt, r = api.state.result, inp = api.state.input;
      var cfg = api.cfg();
      el.appendChild(h('h2', null, 'Estimated taxes and the Form 2210 penalty'));
      if (!r || !r.est) { el.appendChild(h('div', { class: 'alert warn' }, 'Estimated tax could not be computed. ' + ((r && r.missing.length) ? 'Missing: ' + r.missing.map(function (m) { return m.path; }).join(', ') : ''))); return; }
      var E = r.est.fed;
      el.appendChild(h('p', { class: 'lead' }, 'The regular method assumes income arrives evenly, so a December conversion makes it look as if a quarter of that tax was due in April. The annualized income installment method (Form 2210 Schedule AI) uses income actually received through each period. Both are shown so you can see what electing annualization is worth.'));
      el.appendChild(h('div', { class: 'alert ' + (E.recommend === 'annualized' ? 'ok' : 'info') }, h('strong', null, 'Federal: '), E.recommendation));
      if (r.est.ks) el.appendChild(h('div', { class: 'alert info' }, h('strong', null, 'Kansas: '), r.est.ks.recommendation));

      el.appendChild(allocationGrid(api));

      var ec = C.get(cfg, 'federal.estimatedTax');
      var P = function (x) { return fmt.pct(x, 0); };
      var labels = { 'current-90': P(ec.safeHarborCurrentPct) + ' of this year\'s tax', 'prior-100': P(ec.safeHarborPriorPct) + ' of last year\'s tax', 'prior-110': P(ec.safeHarborPriorHighPct) + ' of last year\'s tax (prior AGI over the threshold)' };
      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Federal safe harbor'), kv(api, [
        ['This year\'s total tax', E.currentTax], [P(ec.safeHarborCurrentPct) + ' of this year', E.current90],
        ['Last year\'s tax × ' + fmt.pct(E.priorPct, 0), E.priorAmount === null ? 'Enter last year\'s tax on the Income tab' : E.priorAmount],
        ['Required annual payment (lowest)', E.requiredAnnual], ['Which one binds', labels[E.binding]], ['Regular quarterly installment', E.requiredAnnual / 4],
        ['Withholding (treated as paid evenly)', E.withholding], E.noPenaltyReason ? ['No penalty because', E.noPenaltyReason] : null])));

      var rows = [0, 1, 2, 3].map(function (k) {
        var reg = E.regular.rows[k], ann = E.annualized.rows[k];
        return h('tr', null, h('td', null, 'Q' + (k + 1)), h('td', null, E.dueDates[k]),
          h('td', { class: 'v' }, fmt.money(E.annualizedTax[k])),
          h('td', { class: 'v' }, fmt.money(reg.required)), h('td', { class: 'v' }, fmt.money(ann.required)),
          h('td', { class: 'v' }, fmt.money(reg.paidByDue)),
          h('td', { class: 'v' }, fmt.money(reg.underpaymentAtDue)), h('td', { class: 'v' }, fmt.money(ann.underpaymentAtDue)),
          h('td', { class: 'v' }, fmt.money(reg.penalty, true)), h('td', { class: 'v' }, fmt.money(ann.penalty, true)));
      });
      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Federal installments: regular vs annualized'),
        h('div', { class: 'table-scroll' }, h('table', { class: 'lines' },
          h('thead', null, h('tr', null, ['Period', 'Due', 'Annualized tax', 'Required (regular)', 'Required (annualized)', 'Paid by due date', 'Short (regular)', 'Short (annualized)', 'Penalty (regular)', 'Penalty (annualized)'].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, rows),
          h('tfoot', null, h('tr', { class: 'strong' }, h('td', { colspan: 8 }, 'Projected penalty, through ' + C.get(cfg, 'federal.estimatedTax.penaltyEndDate')), h('td', { class: 'v' }, fmt.money(E.regular.totalPenalty, true)), h('td', { class: 'v' }, fmt.money(E.annualized.totalPenalty, true)))))),
        kv(api, [['Fourth-quarter estimate still needed (annualized method)', E.q4NeededAnnualized], ['Fourth-quarter estimate still needed (regular method)', E.q4NeededRegular], ['Balance with the return after all payments', E.balanceWithReturn]]),
        h('p', { class: 'muted small' }, 'Payments are applied to the earliest unpaid installment; each shortfall accrues interest from its due date until paid, at the IRS quarterly underpayment rates in the tax tables. "Paid by due date" includes withholding spread evenly across the four dates.')));

      if (r.est.ks) {
        var K = r.est.ks;
        el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Kansas K-40ES and Schedule K-210'), kv(api, [
          ['Kansas tax after credits', K.line1], [fmt.pct(C.get(cfg, 'kansas.estimatedTax.safeHarborCurrentPct'), 0) + ' of this year', K.line2],
          [fmt.pct(C.get(cfg, 'kansas.estimatedTax.safeHarborPriorPct'), 0) + ' of last year', K.line3 === null ? 'Enter last year\'s Kansas tax' : K.line3],
          ['Required annual payment', K.requiredAnnual], ['Quarterly installment', K.quarterly], ['Kansas withholding', K.line4],
          ['Estimates required?', K.estimatesRequired ? 'Yes' : 'No — ' + K.noPenaltyReason]]),
          h('div', { class: 'table-scroll' }, h('table', { class: 'lines' },
            h('thead', null, h('tr', null, ['Column', 'Due', 'Required to date (line 9)', 'Annualized (line 10a)', 'Paid to date (line 8)', 'Penalty (regular)', 'Penalty (annualized)'].map(function (x) { return h('th', null, x); }))),
            h('tbody', null, K.rows.map(function (row) {
              return h('tr', null, h('td', null, row.column), h('td', null, row.due), h('td', { class: 'v' }, fmt.money(row.line9)), h('td', { class: 'v' }, fmt.money(row.line10a)),
                h('td', { class: 'v' }, fmt.money(row.line8)), h('td', { class: 'v' }, fmt.money(row.penaltyRegular, true)), h('td', { class: 'v' }, fmt.money(row.penaltyAnnualized, true)));
            })),
            h('tfoot', null, h('tr', { class: 'strong' }, h('td', { colspan: 5 }, 'Projected Kansas penalty'), h('td', { class: 'v' }, fmt.money(K.regularPenalty, true)), h('td', { class: 'v' }, fmt.money(K.annualizedPenalty, true))))))));
      }
      if (r.est.mo) {
        var M = r.est.mo;
        el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Missouri MO-1040ES (display only)'), kv(api, [
          ['Missouri tax', M.tax], ['Missouri withholding', M.withholding], ['Required annual (lowest safe harbor)', M.requiredAnnual], ['Quarterly', M.quarterly],
          ['Estimates required?', M.estimatesRequired ? 'Yes' : 'No — withholding covers it']])));
      }
      el.appendChild(h('div', { class: 'card note' }, h('h3', null, 'A note on withholding from the conversion'),
        h('p', null, 'Tax withheld from an IRA distribution is treated as paid evenly through the year no matter when it is withheld, which sidesteps the quarterly timing problem entirely. The cost: the withheld amount leaves the IRA instead of landing in the Roth, so less money grows tax-free (and before 59½ it is also a taxable, possibly penalized, distribution). Paying the conversion tax from after-tax savings keeps the full conversion in the Roth; that is the approach this tab assumes, with annualization handling the timing.')));
    }
  };

  function allocationGrid(api) {
    var h = api.h, fmt = api.fmt, inp = api.state.input;
    var cfg = api.cfg();
    var ends = C.get(cfg, 'federal.estimatedTax.periodEndMonths') || [];
    var months = TA.engineEstimated.periodMonths(ends);
    var names = { wages: 'Wages', pension: 'Pension', plan401k: '401(k) distributions', iraDist: 'IRA distributions', inheritedIraDist: 'Inherited IRA distributions',
      interest: 'Taxable interest', usTreasuryInterest: 'Treasury interest', dividends: 'Dividends (all holdings)', stGain: 'Short-term gains', ltGain: 'Long-term gains',
      otherIncome: 'Other income', ssBenefits: 'Social Security', spouseSsBenefits: 'Spouse Social Security' };
    var n = C.normalizeInput(inp);
    var annual = function (k) { return k === 'dividends' ? C.sum(n.holdings.map(function (x) { return x.ordinary; })) : n[k]; };
    var keys = TA.engineEstimated.ALLOCATABLE.filter(function (k) { return k !== 'rothConversion' && annual(k) !== 0; });
    var periodLabel = ['Jan–Mar', 'Apr–May', 'Jun–Aug', 'Sep–Dec'];
    var card = h('div', { class: 'card' }, h('h3', null, 'When income arrives'),
      h('p', { class: 'muted small' }, 'Each line is spread evenly by default (by months: ' + months.join(', ') + '). Switch a line to "By period" to enter what was actually received in each period. The Roth conversion uses its date.'));
    if (C.num(inp.rothConversion) > 0) card.appendChild(api.field({ key: 'conversionDate', label: 'Roth conversion date (' + fmt.money(n.rothConversion) + ')', type: 'date', rerender: true }));
    if (!keys.length) { card.appendChild(h('p', { class: 'muted' }, 'No other income entered yet.')); return card; }
    var tbody = h('tbody', null, keys.map(function (k) {
      var a = (inp.alloc && inp.alloc[k]) || { mode: 'even', amounts: ['', '', '', ''] };
      var manual = a.mode === 'manual';
      var setA = function (mut, rer) { api.setDeep(function (s) { s.alloc = s.alloc || {}; s.alloc[k] = s.alloc[k] || { mode: 'even', amounts: ['', '', '', ''] }; mut(s.alloc[k]); }, { rerender: rer }); };
      var sumManual = manual ? C.sum(a.amounts.map(C.num)) : null;
      return h('tr', null, h('td', null, names[k] || k), h('td', { class: 'v' }, fmt.money(annual(k))),
        h('td', null, h('select', { 'aria-label': 'Allocation mode', on: { change: function (e) { setA(function (x) { x.mode = e.target.value; }, true); } } },
          h('option', { value: 'even', selected: !manual ? 'selected' : null }, 'Even'), h('option', { value: 'manual', selected: manual ? 'selected' : null }, 'By period'))),
        [0, 1, 2, 3].map(function (i) {
          return h('td', null, manual ? h('input', { type: 'text', inputmode: 'decimal', class: 'num money', 'aria-label': periodLabel[i], value: a.amounts[i] ? String(a.amounts[i]) : '',
            on: { input: function (e) { setA(function (x) { x.amounts[i] = e.target.value; }); }, change: function () { api.render(); } } }) : h('span', { class: 'muted' }, fmt.money(annual(k) * months[i] / 12)));
        }),
        h('td', { class: 'v ' + (manual && Math.abs(sumManual - annual(k)) > 1 ? 'bad' : '') }, manual ? fmt.money(sumManual) : ''));
    }));
    card.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'edit' },
      h('thead', null, h('tr', null, ['Income', 'Annual', 'Spread'].concat(periodLabel).concat(['Sum']).map(function (x) { return h('th', null, x); }))), tbody)));
    return card;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
