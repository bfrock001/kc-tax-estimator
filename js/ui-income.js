/* Income and deductions tab: the full input inventory, each field with the document box it
 * comes from. Out-of-scope items deliberately have no fields. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  TA.tabs = TA.tabs || {};

  TA.tabs.income = {
    title: 'Income & deductions',
    render: function (el, api) {
      var h = api.h, field = api.field, inp = api.state.input;
      var route = TA.planner.routing(inp);
      var mfj = inp.filingStatus === 'mfj';
      var cfg = api.cfg();
      var working = inp.workState !== 'none' || C.num(inp.wages) > 0;

      el.appendChild(h('h2', null, 'Income and deductions'));
      el.appendChild(h('p', { class: 'lead' }, 'Copy figures from your forms. Blank means zero. Totals update as you type; the bar at the top shows the result.'));

      function section(title, intro, fields, open) {
        var body = h('div', { class: 'grid' }, fields);
        return h('details', { class: 'card section', open: open === false ? null : 'open' }, h('summary', null, h('h3', null, title)), intro ? h('p', { class: 'muted' }, intro) : null, body);
      }

      /* Earned income */
      if (working || route.kcmo) {
        el.appendChild(section('Earned income (W-2)', null, [
          field({ key: 'wages', label: 'Wages', type: 'money', source: 'W-2 box 1' }),
          field({ key: 'fedWithholdingW2', label: 'Federal income tax withheld', type: 'money', source: 'W-2 box 2' }),
          field({ key: 'ssTaxW2', label: 'Social Security tax withheld', type: 'money', source: 'W-2 box 4', note: 'Display only; not used in the calculation.' }),
          field({ key: 'medicareTaxW2', label: 'Medicare tax withheld', type: 'money', source: 'W-2 box 6', note: 'Display only.' }),
          route.missouri ? field({ key: 'moWages', label: 'Missouri state wages', type: 'money', source: 'W-2 box 16, MO row', note: 'Missouri-source income for MO-NRI.' }) : null,
          route.missouri ? field({ key: 'moWithholding', label: 'Missouri tax withheld', type: 'money', source: 'W-2 box 17, MO row' }) : null,
          field({ key: 'ksWages', label: 'Kansas state wages', type: 'money', source: 'W-2 box 16, KS row', note: 'For your records; Kansas taxes residents on all income.' }),
          field({ key: 'ksWithholding', label: 'Kansas tax withheld', type: 'money', source: 'W-2 box 17, KS row' }),
          route.kcmo ? field({ key: 'localWagesKCMO', label: 'Local wages, KCMO', type: 'money', source: 'W-2 box 18', note: 'Critical: check whether this is full-year or partial-year wages. See the KCMO tab.' }) : null,
          route.kcmo ? field({ key: 'kcmoWithheld', label: 'KCMO earnings tax withheld', type: 'money', source: 'W-2 box 19' }) : null,
          field({ key: 'hsaPayroll', label: 'HSA contributions through payroll', type: 'money', source: 'W-2 box 12, code W', note: 'Already excluded from box 1. Entered only to check the limit; never deducted again.' })
        ]));
      }

      /* Retirement */
      var conv = C.num(inp.rothConversion) > 0;
      el.appendChild(section('Retirement income and Roth conversion', null, [
        field({ key: 'pension', label: 'Pension, taxable amount', type: 'money', source: '1099-R box 2a', note: 'Private pension. Fully taxable to Kansas.' }),
        field({ key: 'plan401k', label: '401(k) / 403(b) distributions, taxable', type: 'money', source: '1099-R box 2a', note: 'Employer plans (1040 line 5). Not part of the Form 8606 IRA calculation.' }),
        field({ key: 'iraDist', label: 'Traditional IRA distributions (your own)', type: 'money', source: '1099-R box 1', note: 'Gross amount from your own IRAs. Not inherited. Not the conversion.' }),
        field({ key: 'inheritedIraDist', label: 'Inherited IRA distributions', type: 'money', source: 'separate 1099-R, box 2a', note: 'Fully taxable. Cannot be converted.' }),
        field({ key: 'rothConversion', label: 'Roth conversion amount', type: 'money', source: 'planning input / 1099-R code 2 or 7', note: 'The figure you are solving for. The Conversion planner tab appears once this is above zero.', rerender: true }),
        conv ? field({ key: 'conversionDate', label: 'Conversion date', type: 'date', note: 'Needed for the annualized estimated-tax method.' }) : null,
        field({ key: 'iraBasis', label: 'After-tax basis in your traditional IRAs', type: 'money', source: 'prior-year Form 8606 line 14', note: 'Leave blank if you never made nondeductible contributions.', rerender: true }),
        field({ key: 'iraBalanceBefore', label: 'Value of your own traditional IRAs before the conversion', type: 'money', source: 'current statements', note: 'Optional. Fill this in while planning: the Dec 31 value Form 8606 needs is then worked out as this minus the conversion and distributions, and follows the conversion amount as you change it. Excludes inherited IRAs and 401(k)s.', rerender: true }),
        C.isBlank(inp.iraBalanceBefore)
          ? field({ key: 'iraYearEndBalance', label: 'Dec 31 value of all your own traditional IRAs', type: 'money', source: 'year-end statements', note: 'Form 8606 line 6, needed when you have basis. Excludes inherited IRAs and 401(k)s. After the year ends, use the statement figure and clear the box above.' })
          : h('div', { class: 'muted small' }, 'Dec 31 value of your own traditional IRAs (calculated): ' + api.fmt.money(C.normalizeInput(api.fullInput()).iraYearEndBalance)),
        field({ key: 'inheritedIraBalance', label: 'Inherited IRA balance', type: 'money', source: 'statement', note: 'Only used to check that a conversion is not drawn from an inherited IRA. Excluded from Form 8606.' }),
        field({ key: 'fedWithholding1099R', label: 'Federal tax withheld from distributions', type: 'money', source: '1099-R box 4' }),
        field({ key: 'stateWithholding1099R', label: 'Kansas tax withheld from distributions', type: 'money', source: '1099-R box 14' })
      ]));

      /* Investment income */
      var invFields = [
        field({ key: 'interest', label: 'Taxable interest (bank, CDs, corporate)', type: 'money', source: '1099-INT box 1' }),
        field({ key: 'usTreasuryInterest', label: 'U.S. savings bond and Treasury interest', type: 'money', source: '1099-INT box 3', note: 'Federally taxable; subtracted for Kansas and Missouri. EE bond redemption interest goes here.' }),
        field({ key: 'taxExemptNonKS', label: 'Tax-exempt interest, non-Kansas municipal bonds', type: 'money', source: '1099-INT box 8 / 1099-DIV box 12', note: 'Exempt federally, but Kansas adds it back. Also counts toward Social Security and IRMAA.' }),
        field({ key: 'taxExemptKS', label: 'Tax-exempt interest, Kansas municipal bonds', type: 'money', source: 'same boxes, Kansas issuers', note: 'Exempt federally and in Kansas.' }),
        route.missouri ? field({ key: 'taxExemptMoIssuers', label: '…of the above, from Missouri issuers', type: 'money', note: 'Missouri adds back municipal interest from other states only.' }) : null,
        field({ key: 'stGain', label: 'Short-term capital gain (loss)', type: 'money', source: '1099-B / Schedule D line 7', note: 'Enter a loss with a minus sign.' }),
        field({ key: 'ltGain', label: 'Long-term capital gain (loss)', type: 'money', source: '1099-B / Schedule D', note: 'Excluding capital gain distributions, which go under Dividends above.' }),
        field({ key: 'stCarryover', label: 'Short-term capital loss carryover from last year', type: 'money', source: 'prior-year Capital Loss Carryover Worksheet line 8' }),
        field({ key: 'ltCarryover', label: 'Long-term capital loss carryover from last year', type: 'money', source: 'prior-year Capital Loss Carryover Worksheet line 13' }),
        showSingle(inp, 'section199aDividends', 'reit') ? field({ key: 'section199aDividends', label: 'Section 199A dividends (REIT)', type: 'money', source: '1099-DIV box 5 · last year: Form 8995 line 6', note: 'Already inside the ordinary dividends above. Earns the ' + api.fmt.pct(C.get(cfg, 'federal.qbi.rate'), 0) + ' deduction.' }) : null,
        showSingle(inp, 'foreignTaxPaid', 'foreignTax') ? field({ key: 'foreignTaxPaid', label: 'Foreign tax paid', type: 'money', source: '1099-DIV box 7 / 1099-INT box 6 · last year: Schedule 3 line 1, Form 1116 line 9', note: 'Passive foreign tax on funds and stocks. Becomes a credit.', rerender: true }) : null,
        C.normalizeInput(api.fullInput()).foreignTaxPaid > C.num(C.get(cfg, 'federal.foreignTaxCredit.directLimit.' + (mfj ? 'mfj' : 'single')))
          ? field({ key: 'foreignSourceIncome', label: 'Foreign-source income', type: 'money', source: 'broker\'s foreign tax summary · last year: Form 1116 line 15', note: 'Needed to check the Form 1116 limit. Foreign tax above $' + C.num(C.get(cfg, 'federal.foreignTaxCredit.directLimit.' + (mfj ? 'mfj' : 'single'))) + ' requires that form.' })
          : null,
        field({ key: 'otherIncome', label: 'Other taxable income', type: 'money', source: 'Schedule 1', note: 'Catch-all for small items (e.g. a taxable state refund).' })
      ];
      var inv = section('Investment income', null, invFields);
      inv.insertBefore(dividendBlock(api), inv.lastChild); // dividends lead the section
      el.appendChild(inv);

      /* Social Security */
      el.appendChild(section('Social Security and Medicare', null, [
        field({ key: 'ssBenefits', label: 'Your Social Security benefits', type: 'money', source: 'SSA-1099 box 5, or a planning figure' }),
        mfj ? field({ key: 'spouseSsBenefits', label: 'Spouse Social Security benefits', type: 'money', source: 'SSA-1099 box 5' }) : null,
        field({ key: 'medicarePremiums', label: 'Medicare premiums paid (Parts B, D, Medicare Advantage)', type: 'money', source: 'SSA-1099 (deducted from benefits) plus any paid directly', note: 'Entered once here; counted as a medical expense below.' })
      ]));

      /* Adjustments */
      el.appendChild(section('Adjustments to income', null, [
        field({ key: 'hsaDirect', label: 'HSA contributions you made outside payroll', type: 'money', source: 'Form 8889 line 2', note: 'Only money you deposited yourself. Never payroll contributions.' }),
        field({ key: 'hsaCoverage', label: 'HSA coverage', type: 'select', options: [['self', 'Self-only'], ['family', 'Family']], note: mfj ? 'With a spouse HSA: family means one family plan and one shared limit; self-only means each of you has your own plan.' : null }),
        field({ key: 'hsaMonths', label: 'Months HSA-eligible', type: 'int', note: mfj ? '1–12, for both of you. Medicare enrollment ends eligibility.' : '1–12. Medicare enrollment ends eligibility.' }),
        mfj ? field({ key: 'spouseHasHsa', label: 'My spouse also has an HSA', type: 'check', rerender: true }) : null,
        mfj && inp.spouseHasHsa ? field({ key: 'spouseHsaPayroll', label: 'Spouse HSA contributions through payroll', type: 'money', source: 'Spouse W-2 box 12, code W', note: 'Already excluded from box 1. Entered only to check the limit; never deducted again.' }) : null,
        mfj && inp.spouseHasHsa ? field({ key: 'spouseHsaDirect', label: 'Spouse HSA contributions made outside payroll', type: 'money', source: 'Form 8889 line 2, spouse copy', note: 'Only money your spouse deposited. Never payroll contributions.' }) : null,
        field({ key: 'otherAdjustments', label: 'Other adjustments to income', type: 'money', source: 'Schedule 1 Part II' })
      ]));

      /* Itemized: medical */
      var mileRates = C.get(cfg, 'federal.medical.mileageRates') || [];
      el.appendChild(section('Medical expenses', 'These total into one Schedule A line, which is deductible only above ' + Math.round(C.num(C.get(cfg, 'federal.medical.floorPct')) * 1000) / 10 + '% of AGI. Medicare premiums from above are included automatically.', [
        field({ key: 'healthPremiums', label: 'Health insurance premiums (private, after-tax)', type: 'money' }),
        field({ key: 'ltcPremiumsYou', label: 'Long-term care insurance premiums, you', type: 'money', note: 'Capped by age; the cap is in the tax tables.' }),
        mfj ? field({ key: 'ltcPremiumsSpouse', label: 'Long-term care insurance premiums, spouse', type: 'money' }) : null,
        field({ key: 'dentalVision', label: 'Dental and vision', type: 'money' }),
        field({ key: 'prescriptions', label: 'Prescriptions', type: 'money' }),
        field({ key: 'doctorOther', label: 'Doctors, hospital, lab, other out-of-pocket', type: 'money' })
      ].concat(mileRates.map(function (row, i) {
        return field({ id: 'miles' + i, help: 'miles', label: 'Medical miles, ' + row[0], type: 'int', note: row[1] == null ? 'Rate not yet published.' : (row[1] * 100).toFixed(1) + '¢ a mile',
          get: function () { return (inp.medicalMiles || [])[i]; },
          set: function (v) { api.setDeep(function (s) { s.medicalMiles = s.medicalMiles || []; s.medicalMiles[i] = v; }); } });
      }))));

      /* Itemized: other */
      el.appendChild(section('Taxes, interest and gifts', 'Federal: whichever is larger, itemized or standard, is used automatically. Kansas decides separately and may itemize even when federal does not.', [
        field({ key: 'realEstateTax', label: 'Real estate taxes', type: 'money', source: 'county tax statement' }),
        field({ key: 'personalPropertyTax', label: 'Personal property tax (vehicles)', type: 'money', source: 'county tax statement' }),
        field({ key: 'saltIncomeTaxMode', label: 'State and local income tax for the SALT deduction', type: 'select', options: [['auto', 'Compute from withholding and estimates'], ['manual', 'Enter my own figure']], rerender: true,
          note: 'Automatic adds Kansas, Missouri and KCMO withholding, Kansas estimates paid this year, and any prior-year balance below.' }),
        inp.saltIncomeTaxMode === 'manual' ? field({ key: 'stateLocalIncomeTaxManual', label: 'State and local income tax paid', type: 'money' }) :
          field({ key: 'saltPriorYearPaid', label: 'Prior-year state balance paid this year', type: 'money', note: 'E.g. the Kansas balance due paid with last year\'s return in April.' }),
        field({ key: 'mortgageInterest', label: 'Mortgage interest', type: 'money', source: 'Form 1098 box 1' }),
        field({ key: 'mortgageInsurance', label: 'Mortgage insurance premiums', type: 'money', source: 'Form 1098 box 5' }),
        field({ key: 'charityCash', label: 'Charitable gifts, cash', type: 'money', note: (C.num(C.get(cfg, 'federal.charitable.itemizerFloorPct')) > 0 ? 'Itemizers: reduced by ' + +(C.get(cfg, 'federal.charitable.itemizerFloorPct') * 100).toFixed(2) + '% of AGI. ' : '') +
          (C.num(C.get(cfg, 'federal.charitable.nonItemizer.' + inp.filingStatus)) > 0 ? 'Non-itemizers can deduct cash gifts up to $' + C.num(C.get(cfg, 'federal.charitable.nonItemizer.' + inp.filingStatus)).toLocaleString('en-US') + '.' : '') }),
        field({ key: 'charityNonCash', label: 'Charitable gifts, non-cash (thrift value)', type: 'money', rerender: true, note: 'One total. Above $' + C.num(C.get(cfg, 'federal.charitable.nonCashWarn8283')).toLocaleString('en-US') + ' needs Form 8283.' }),
        C.num(inp.charityNonCash) > C.num(C.get(cfg, 'federal.charitable.nonCashWarn8283')) ? field({ key: 'ack8283', label: 'I will file Form 8283 for these non-cash gifts', type: 'check' }) : null
      ]));

      if (route.kansas) {
        el.appendChild(section('Kansas: other modifications', 'Social Security, U.S. obligation interest and municipal bond interest are handled automatically from the fields above.', [
          field({ key: 'ksFthbContribution', label: 'First-time home buyer savings account contributions', type: 'money', source: 'Kansas Schedule FHBS',
            note: C.num(C.get(cfg, 'kansas.firstTimeHomeBuyer.annualLimit.' + inp.filingStatus)) > 0 ? 'Kansas subtracts up to $' + C.num(C.get(cfg, 'kansas.firstTimeHomeBuyer.annualLimit.' + inp.filingStatus)).toLocaleString('en-US') + ' a year per account. Not a federal deduction.' : 'Kansas-only subtraction. Not a federal deduction.' }),
          field({ key: 'ksOtherAdditions', label: 'Other Kansas additions', type: 'money', source: (C.get(cfg, 'kansas.scheduleSLabels.otherAdditions') || 'Schedule S') }),
          field({ key: 'ksOtherSubtractions', label: 'Other Kansas subtractions', type: 'money', source: (C.get(cfg, 'kansas.scheduleSLabels.otherSubtractions') || 'Schedule S') })
        ], false));
      }

      /* Payments */
      var pay = section('Estimated payments and last year', 'Dates matter for the penalty calculation. Leave a date blank to assume the payment was made on its due date.', [
        field({ key: 'priorFedAgi', label: 'Last year\'s federal AGI', type: 'money', source: 'prior-year 1040 line 11', note: 'Above $' + C.num(C.get(cfg, 'federal.estimatedTax.highIncomeAgi.' + inp.filingStatus)).toLocaleString('en-US') + ' the prior-year safe harbor is ' + Math.round(C.num(C.get(cfg, 'federal.estimatedTax.safeHarborPriorHighPct')) * 100) + '%.' }),
        field({ key: 'priorFedTax', label: 'Last year\'s federal total tax', type: 'money', source: 'prior-year 1040 line 24' }),
        route.kansas ? field({ key: 'priorKsTax', label: 'Last year\'s Kansas tax', type: 'money', source: 'prior-year K-40 line 18' }) : null,
        route.missouri ? field({ key: 'priorMoTax', label: 'Last year\'s Missouri tax', type: 'money', source: 'prior-year MO-1040' }) : null
      ]);
      pay.appendChild(paymentsGrid(api, 'fedEst', 'Federal estimated payments (1040-ES)', C.get(cfg, 'federal.estimatedTax.dueDates')));
      if (route.kansas) pay.appendChild(paymentsGrid(api, 'ksEst', 'Kansas estimated payments (K-40ES)', C.get(cfg, 'kansas.estimatedTax.dueDates')));
      el.appendChild(pay);

      el.appendChild(h('p', { class: 'muted small' }, 'Not modeled (no fields on purpose): AMT, self-employment, rental, K-1s, foreign income, dependents and credits, education, energy credits, head of household and married filing separately, kiddie tax, NOLs, other states, part-year residency, RMD calculation.'));
    }
  };

  /* The single REIT and foreign tax boxes serve Simple totals. By holding has columns instead,
   * so there they show only for a figure typed before the columns existed. */
  function showSingle(inp, key, column) {
    if (C.dividendEntry(inp) === 'simple') return true;
    return C.num(inp[key]) > 0 && !(inp.holdings || []).some(function (r) { return C.num(r[column]) > 0; });
  }

  /* Switching $ <-> % converts the figure, so a dollar amount is never read as a percent. */
  function convertQualified(value, ordinary, to) {
    if (C.isBlank(value)) return '';
    var o = C.num(ordinary), v = C.num(value);
    if (!(o > 0)) return to === 'pct' && v <= 100 ? String(v) : '';
    return String(to === 'pct' ? Math.round(v / o * 1e6) / 1e4 : Math.round(v * o) / 100);
  }

  /* The dollar amount a percentage works out to. */
  function qualifiedNote(api, value, ordinary, mode) {
    if (mode !== 'pct' || C.isBlank(value)) return '';
    var o = C.num(ordinary);
    return o > 0 ? '= ' + api.fmt.money(o * C.clamp(C.num(value), 0, 100) / 100) : 'of ordinary';
  }

  function qualifiedControl(api, id, label, value, mode, onValue, onMode) {
    var h = api.h;
    return h('div', { class: 'qual' },
      h('input', { id: id, type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'num money', 'aria-label': label, placeholder: '0',
        value: C.isBlank(value) || value === 0 ? '' : String(value), on: { input: function (e) { onValue(e.target.value); } } }),
      h('select', { 'aria-label': label + ': dollars or percent', on: { change: function (e) { onMode(e.target.value); } } },
        [['usd', '$'], ['pct', '%']].map(function (o) { return h('option', { value: o[0], selected: o[0] === mode ? 'selected' : null }, o[1]); })));
  }

  /* The Simple totals version of the qualified field, laid out like the others. */
  function qualifiedTotal(api) {
    var h = api.h, inp = api.state.input;
    var mode = inp.divQualMode === 'pct' ? 'pct' : 'usd';
    var note = h('span', { id: 'divQualNote' }, qualifiedNote(api, inp.divQualified, inp.divOrdinary, mode) || 'Part of the ordinary total, never more.');
    function refresh() { note.textContent = qualifiedNote(api, inp.divQualified, inp.divOrdinary, mode) || 'Part of the ordinary total, never more.'; }
    var el = h('div', { class: 'field' },
      h('span', { class: 'lbl' }, h('label', { for: 'f-divQualified' }, 'Qualified dividends (total)'), TA.help.icon('divQualified', 'Qualified dividends (total)')),
      qualifiedControl(api, 'f-divQualified', 'Qualified dividends (total)', inp.divQualified, mode,
        function (v) { api.set('divQualified', v); refresh(); },
        function (to) { api.setDeep(function (s) { s.divQualified = convertQualified(s.divQualified, s.divOrdinary, to); s.divQualMode = to; }, { rerender: true }); }),
      h('div', { class: 'help' }, h('span', { class: 'src' }, '1099-DIV box 1b'), ' · ', note));
    return { el: el, refresh: refresh };
  }

  /* Dividends either as totals or one row per holding. Each keeps its own figures; only the
   * selected one is counted. */
  function dividendBlock(api) {
    var h = api.h, field = api.field, inp = api.state.input;
    var mode = C.dividendEntry(inp);
    var rows = inp.holdings || [];
    var totals = C.num(inp.divOrdinary) + C.num(inp.divCapGainDist);
    var inRows = C.sum(rows.map(function (r) { return C.num(r.ordinary) + C.num(r.capGainDist); }));
    var idle = mode === 'simple' ? inRows : totals;
    var out = h('div', { class: 'dividends' }, h('h4', null, 'Dividends'),
      h('div', { class: 'grid' }, field({ key: 'divEntry', label: 'How to enter dividends', type: 'select', options: [['simple', 'Simple totals'], ['detail', 'By holding (one row per fund)']],
        get: function () { return mode; }, set: function (v) { api.setDeep(function (s) { s.divEntry = v; }, { rerender: true }); } })));
    if (idle) out.appendChild(h('div', { class: 'alert warn small' }, mode === 'simple'
      ? 'Your rows under "By holding" are kept but not counted while Simple totals is selected.'
      : 'Your simple totals are kept but not counted while By holding is selected.'));
    var qual = mode === 'simple' ? qualifiedTotal(api) : null;
    out.appendChild(mode === 'detail' ? holdingsTable(api) : h('div', { class: 'grid' },
      field({ key: 'divOrdinary', label: 'Ordinary dividends (total)', type: 'money', source: '1099-DIV box 1a, all accounts added', set: function (v) { api.set('divOrdinary', v); qual.refresh(); } }),
      qual.el,
      field({ key: 'divCapGainDist', label: 'Capital gain distributions (total)', type: 'money', source: '1099-DIV box 2a' }),
      field({ key: 'divUsgo', label: 'From U.S. government obligations', type: 'money', source: 'fund company\'s yearly statement', note: 'Optional. The part of ordinary dividends Kansas and Missouri do not tax.' })));
    return out;
  }

  /* The column that is worked out: dollars when a percent is typed, percent when dollars are. */
  function qualifiedOther(api, value, ordinary, mode) {
    var o = C.num(ordinary);
    if (C.isBlank(value) || !(o > 0)) return '—';
    var v = C.num(value);
    return mode === 'pct' ? api.fmt.money(o * C.clamp(v, 0, 100) / 100) : api.fmt.pct(v / o, 1);
  }

  function holdingsTable(api) {
    var h = api.h, inp = api.state.input;
    var rows = inp.holdings || [];
    /* one $ / % choice for every row */
    var qMode = inp.holdQualMode || (rows.some(function (r) { return r.qualMode === 'pct'; }) ? 'pct' : 'usd');
    function own(row) { return row.qualMode === 'pct' ? 'pct' : 'usd'; }
    /* the row's qualified figure in the chosen unit, even if it was saved in the other */
    function entered(row) { return own(row) === qMode ? row.qualified : convertQualified(row.qualified, row.ordinary, qMode); }
    function setQualMode(to) {
      api.setDeep(function (s) {
        (s.holdings || []).forEach(function (row) { if (own(row) !== to) row.qualified = convertQualified(row.qualified, row.ordinary, to); row.qualMode = to; });
        s.holdQualMode = to;
      }, { rerender: true });
    }
    /* totals row, refreshed as you type so a mistyped amount shows up */
    var foot = h('tr', { class: 'strong' });
    function refreshTotals() {
      var list = C.normalizeInput(api.fullInput()).holdings;
      function total(f) { return C.sum(list.map(f)); }
      var ordinary = total(function (x) { return x.ordinary; }), qualified = total(function (x) { return x.qualified; });
      var cell = function (text) { return h('td', { class: 'v' }, text); };
      var money = function (f) { return cell(api.fmt.money(total(f))); };
      foot.textContent = '';
      [h('td', null, 'Totals'), cell(api.fmt.money(ordinary)), cell(ordinary > 0 ? api.fmt.pct(qualified / ordinary, 1) : '—'), cell(api.fmt.money(qualified)),
        money(function (x) { return x.capGainDist; }), money(function (x) { return x.reit; }), money(function (x) { return x.foreignTax; }),
        money(function (x) { return x.ordinary * x.usgoPct / 100; }), h('td', null), h('td', null)].forEach(function (td) { foot.appendChild(td); });
    }
    /* Form 1116 adds a field once foreign tax passes the direct limit: redraw when that changes */
    function needsForeignIncome() {
      var fs = inp.filingStatus === 'mfj' ? 'mfj' : 'single';
      return C.normalizeInput(api.fullInput()).foreignTaxPaid > C.num(C.get(api.cfg(), 'federal.foreignTaxCredit.directLimit.' + fs));
    }
    var hadForeignIncome = needsForeignIncome();
    function upd(i, k, v, rer) { api.setDeep(function (s) { s.holdings[i][k] = v; }, { rerender: rer }); refreshTotals(); }
    var tbody = h('tbody', null, rows.map(function (r, i) {
      var calc = h('td', { class: 'calc' }, qualifiedOther(api, entered(r), r.ordinary, qMode));
      function refresh() { var row = api.state.input.holdings[i]; calc.textContent = qualifiedOther(api, entered(row), row.ordinary, qMode); }
      function num(k, label) { return h('td', null, h('input', { type: 'text', inputmode: 'decimal', class: 'num money', 'aria-label': label, value: r[k] ? String(r[k]) : '', on: { input: function (e) { upd(i, k, e.target.value); refresh(); }, change: k === 'foreignTax' ? function () { if (needsForeignIncome() !== hadForeignIncome) api.render(); } : null } })); }
      var q = entered(r);
      var qCell = h('td', null, h('input', { type: 'text', inputmode: 'decimal', class: 'num ' + (qMode === 'pct' ? 'pct' : 'money'), 'aria-label': qMode === 'pct' ? 'Qualified percent' : 'Qualified dividends',
        value: C.isBlank(q) || q === 0 ? '' : String(q), on: { input: function (e) { api.setDeep(function (s) { s.holdings[i].qualified = e.target.value; s.holdings[i].qualMode = qMode; }); refresh(); refreshTotals(); } } }));
      return h('tr', null,
        h('td', null, h('input', { type: 'text', value: r.name || '', 'aria-label': 'Holding name', placeholder: 'e.g. Brokerage – VTI', on: { input: function (e) { upd(i, 'name', e.target.value); } } })),
        num('ordinary', 'Ordinary dividends'),
        qMode === 'pct' ? qCell : calc,
        qMode === 'pct' ? calc : qCell,
        num('capGainDist', 'Capital gain distributions'),
        num('reit', 'REIT (Section 199A) dividends'),
        num('foreignTax', 'Foreign tax paid'),
        h('td', null, h('input', { type: 'text', inputmode: 'decimal', class: 'num pct', 'aria-label': 'USGO percent', value: r.usgoPct ? String(r.usgoPct) : '', on: { input: function (e) { upd(i, 'usgoPct', e.target.value); } } })),
        h('td', { class: 'c' }, h('input', { type: 'checkbox', 'aria-label': 'Treasury fund', checked: !!r.treasuryFund, on: { change: function (e) { upd(i, 'treasuryFund', e.target.checked); } } })),
        h('td', null, h('button', { type: 'button', class: 'small', 'aria-label': 'Remove holding', on: { click: function () { api.setDeep(function (s) { s.holdings.splice(i, 1); }, { rerender: true }); } } }, '✕')));
    }));
    refreshTotals();
    return h('div', { class: 'holdings' },
      h('h4', null, 'One row per fund or account'),
      h('p', { class: 'muted small' }, 'Ordinary = 1099-DIV box 1a; qualified = box 1b (part of 1a, never more); capital gain distributions = box 2a; REIT = box 5 (already inside 1a); foreign tax = box 7. The totals row adds every holding; under USGO % it shows the dollar amount. Choose whether you type box 1b in dollars or as a percent of box 1a; the other column is worked out. USGO % is from the fund company\'s annual "U.S. government obligations" statement: that share of the ordinary dividend is subtracted for Kansas and Missouri. Tick "Treasury fund" for T-bill funds (SGOV and similar): their dividends are ordinary, never qualified.'),
      h('div', { class: 'grid' }, api.field({ key: 'holdQualMode', label: 'Enter qualified dividends as', type: 'select', options: [['usd', 'Dollars ($)'], ['pct', 'Percent (%)']], get: function () { return qMode; }, set: setQualMode })),
      h('div', { class: 'table-scroll' }, h('table', { class: 'edit' },
        h('thead', null, h('tr', null, [['Holding', 'h.name'], ['Ordinary (1a)', 'h.ordinary'], ['Qualified %', 'h.qualPct'], ['Qualified (1b)', 'h.qualified'], ['Cap. gain dist. (2a)', 'h.capGainDist'], ['REIT (box 5)', 'h.reit'], ['Foreign tax (box 7)', 'h.foreignTax'], ['USGO %', 'h.usgoPct'], ['Treasury fund', 'h.treasuryFund'], ['', null]].map(function (x) { return h('th', null, x[0], x[1] ? TA.help.icon(x[1], x[0]) : null); }))),
        tbody, rows.length ? h('tfoot', null, foot) : null)),
      h('button', { type: 'button', on: { click: function () { api.setDeep(function (s) { s.holdings = s.holdings || []; s.holdings.push({ name: '', ordinary: '', qualified: '', qualMode: qMode, capGainDist: '', reit: '', foreignTax: '', usgoPct: '', treasuryFund: false }); }, { rerender: true }); } } }, '+ Add holding'));
  }

  function paymentsGrid(api, key, title, dueDates) {
    var h = api.h, inp = api.state.input;
    var list = inp[key] || [];
    return h('div', { class: 'payments' }, h('h4', null, title),
      h('div', { class: 'table-scroll' }, h('table', { class: 'edit' },
        h('thead', null, h('tr', null, h('th', null, 'Quarter'), h('th', null, 'Due'), h('th', null, 'Amount paid', TA.help.icon('est.amount', 'Amount paid')), h('th', null, 'Date paid', TA.help.icon('est.date', 'Date paid')))),
        h('tbody', null, [0, 1, 2, 3].map(function (i) {
          var p = list[i] || { amount: '', date: '' };
          function upd(k, v) { api.setDeep(function (s) { s[key] = s[key] || [{}, {}, {}, {}]; s[key][i] = Object.assign({ amount: '', date: '' }, s[key][i] || {}); s[key][i][k] = v; }); }
          return h('tr', null, h('td', null, 'Q' + (i + 1)), h('td', null, dueDates ? (dueDates[i] || '—') : '—'),
            h('td', null, h('input', { type: 'text', inputmode: 'decimal', class: 'num money', 'aria-label': 'Q' + (i + 1) + ' amount', value: p.amount ? String(p.amount) : '', on: { input: function (e) { upd('amount', e.target.value); } } })),
            h('td', null, h('input', { type: 'date', 'aria-label': 'Q' + (i + 1) + ' date', value: p.date || '', on: { change: function (e) { upd('date', e.target.value); } } })));
        })))));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
