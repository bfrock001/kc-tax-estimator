/* Conversion planner tab: stacked income, headroom panel, marginal-rate chart, IRMAA panel.
 * Shows the cost of a decision; never recommends a conversion amount. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  TA.tabs = TA.tabs || {};

  TA.tabs.planner = {
    title: 'Conversion planner',
    render: function (el, api) {
      var h = api.h, fmt = api.fmt, st = api.state, r = st.result;
      var cfg = api.cfg();
      el.appendChild(h('h2', null, 'Roth conversion planner'));
      if (!r || !r.fed) { el.appendChild(h('div', { class: 'alert error' }, 'The federal return could not be computed; see Results.')); return; }
      var full = api.fullInput();
      var inp = C.normalizeInput(full);
      var f = r.fed;

      el.appendChild(h('div', { class: 'grid' }, api.field({ key: 'rothConversion', label: 'Roth conversion amount', type: 'money', rerender: true, note: 'Change it here or on the Income tab. Press Tab or click away to redraw.' })));
      if (inp.inheritedIraDist > 0) el.appendChild(h('div', { class: 'alert info' }, 'This distribution is taxable income you cannot convert. A non-spouse beneficiary has no legal path to convert an inherited IRA to a Roth. It stacks ahead of your conversion and reduces the room available, so the conversion figure below is already net of it.'));

      var cost = TA.planner.conversionCost(full, cfg);
      var marg = TA.planner.marginal(full, cfg, true);
      el.appendChild(h('div', { class: 'cards' },
        stat('Tax caused by this conversion', cost ? fmt.money(cost.total) : '—', cost ? 'Federal ' + fmt.money(cost.federal) + (r.ks ? ' · Kansas ' + fmt.money(cost.kansas) : '') : ''),
        stat('Average rate on the conversion', cost && inp.rothConversion > 0 ? fmt.pct(cost.average) : '—', 'Extra tax ÷ amount converted'),
        stat('Rate on the next $100', marg ? fmt.pct(marg.total) : '—', marg ? 'Federal ' + fmt.pct(marg.federal) + (r.ks ? ' · Kansas ' + fmt.pct(marg.kansas) : '') : '')));
      function stat(t, b, s) { return h('div', { class: 'stat' }, h('div', { class: 'stat-title' }, t), h('div', { class: 'stat-big' }, b), h('div', { class: 'stat-sub' }, s)); }

      /* Stacked income */
      var stack = [
        ['Wages', f.wages], ['Pension and 401(k)', f.pensionTaxable], ['Inherited IRA distributions', inp.inheritedIraDist],
        ['Own IRA distributions (taxable)', f.form8606.taxableDistribution], ['Interest', f.taxableInterest], ['Dividends', f.ordinaryDividends],
        ['Capital gain (loss)', f.capitalGain], ['Other income', f.otherIncome], ['Taxable Social Security', f.ssTaxable], ['Adjustments', -f.adjustments]
      ].filter(function (x) { return x[1]; });
      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Income stacked before the conversion'),
        h('table', { class: 'kv' }, h('tbody', null, stack.map(function (x) { return h('tr', null, h('th', null, x[0]), h('td', { class: 'v' }, fmt.money(x[1]))); }),
          h('tr', { class: 'strong' }, h('th', null, 'Conversion (taxable part)'), h('td', { class: 'v' }, fmt.money(f.form8606.taxableConversion))),
          h('tr', { class: 'strong' }, h('th', null, 'Federal AGI'), h('td', { class: 'v' }, fmt.money(f.agi))))),
        f.ssGross > 0 ? h('p', { class: 'muted small' }, 'Taxable Social Security above already includes benefits pulled in by the conversion; the chart below shows that ramp.') : null));

      /* Headroom */
      var hr = TA.planner.headroom(full, cfg, st.overrides);
      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Headroom: how much more you could convert before each threshold'),
        h('div', { class: 'table-scroll' }, h('table', { class: 'lines' },
          h('thead', null, h('tr', null, ['Threshold', 'Measured on', 'Threshold amount', 'Now', 'More conversion before it', 'Rate just past it'].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, hr.rows.map(function (row) {
            var more = row.conversionAt === null ? 'Not reached below $5 million' : row.past ? 'Already crossed' : fmt.money(row.headroom);
            return h('tr', { class: row.past ? 'muted' : null }, h('td', null, row.label), h('td', null, row.metric), h('td', { class: 'v' }, fmt.money(row.target)),
              h('td', { class: 'v' }, fmt.money(row.currentValue)), h('td', { class: 'v strong' }, more),
              h('td', { class: 'v' }, row.rateAfter && !row.past ? fmt.pct(row.rateAfter.total) + (r.ks ? ' (fed ' + fmt.pct(row.rateAfter.federal) + ')' : '') : '—'));
          })))),
        h('p', { class: 'muted small' }, '"More conversion before it" is on top of the conversion already entered. Thresholds are solved by re-running the full federal calculation, so the senior-deduction phase-out and Social Security ramp are included. IRMAA rows are cliffs: crossing by one dollar costs the whole tier for a year.')));

      /* Chart */
      var maxDefault = Math.max(300000, Math.ceil((inp.rothConversion + 150000) / 25000) * 25000);
      var max = st.ui.chartMax || maxDefault;
      var chartBox = h('div', { class: 'chart-box' });
      var maxInput = h('input', { type: 'text', inputmode: 'numeric', class: 'num money', value: String(max), 'aria-label': 'Chart maximum',
        on: { change: function (e) { var v = C.num(e.target.value); api.setUi('chartMax', v > 0 ? v : null); } } });
      var card = h('div', { class: 'card' }, h('h3', null, 'Marginal rate by conversion amount'),
        h('div', { class: 'row' }, h('label', null, 'Show conversions up to ', maxInput)),
        chartBox,
        h('p', { class: 'muted small' }, 'Each point re-runs the full federal' + (r.ks ? ' and Kansas' : '') + ' return in $2,500 steps (exact rates, not the tax table) and plots the tax on the next $100. Spikes come from the Social Security ramp, the senior-deduction phase-out, gains moving from 0% to 15%, NIIT, and bracket steps. Dashed lines mark IRMAA tier boundaries (cliffs, not rates). The solid line marks your current conversion.'));
      el.appendChild(card);
      var ch = TA.planner.chart(full, cfg, st.overrides, { max: max, step: 2500 });
      var irm = TA.planner.irmaa(f.magiIrmaa, inp.filingStatus, st.year, C.people(inp, st.year), st.overrides);
      var vlines = [];
      if (irm) {
        var baseMagi = f.magiIrmaa - f.form8606.taxableConversion; // IRMAA MAGI with no conversion
        var taxableShare = 1 - (f.form8606.ratio || 0);           // part of each converted dollar that is taxable
        irm.thresholds.forEach(function (t, i) { if (i > 0 && taxableShare > 0) vlines.push({ x: (t - baseMagi) / taxableShare, label: 'IRMAA ' + i }); });
      }
      setTimeout(function () {
        TA.chart.lineChart(chartBox, {
          title: 'Marginal tax rate by Roth conversion amount',
          points: ch.points.map(function (p) { return { x: p.conversion, ys: r.ks || r.mo ? [p.marginalTotal, p.marginalFederal] : [p.marginalFederal] }; }),
          series: r.ks || r.mo ? [{ name: 'Federal + state', cls: 's1' }, { name: 'Federal only', cls: 's2' }] : [{ name: 'Federal', cls: 's1' }],
          vlines: vlines, marker: inp.rothConversion > 0 ? { x: inp.rothConversion, label: 'now' } : null,
          xFmt: function (x, long) { return long ? 'Conversion ' + fmt.money(x) : (x >= 1000 ? '$' + Math.round(x / 1000) + 'k' : '$' + x); },
          yFmt: function (y, long) { return (y * 100).toFixed(long ? 1 : 0) + '%'; },
          xLabel: 'Roth conversion amount', yMin: 0
        });
      }, 0);

      /* IRMAA */
      if (irm) {
        var ppl = irm.enrolled.map(function (e) { return (e.who === 'you' ? 'You' : 'Spouse') + ': ' + e.months + ' month' + (e.months === 1 ? '' : 's'); }).join(', ');
        el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Medicare IRMAA (information only — not a tax)'),
          h('p', null, h('strong', null, st.year + ' income sets ' + irm.premiumYear + ' Medicare premiums'), ' (two-year lookback). ', irm.note),
          h('table', { class: 'kv' }, h('tbody', null,
            row('IRMAA MAGI (AGI + tax-exempt interest)', fmt.money(irm.magi)),
            row('Tier', irm.tier === 0 ? 'Standard premium (no surcharge)' : 'Tier ' + irm.tier + ' of ' + (irm.tierCount - 1)),
            row('Part B monthly premium, per person', fmt.money(irm.partBMonthly, true)),
            row('Part D monthly surcharge, per person', fmt.money(irm.partDMonthly, true)),
            row('Surcharge above the standard premium, per person per month', fmt.money(irm.surchargeMonthlyPerPerson, true)),
            row('Months enrolled in ' + irm.premiumYear, ppl || 'Not enrolled'),
            row('Annual surcharge' + (irm.enrolledCount > 1 ? ' (both spouses — IRMAA is charged per person)' : ''), fmt.money(irm.annualSurcharge, true)),
            irm.nextThreshold !== null ? row('Room before the next tier', fmt.money(irm.roomToNext)) : null,
            irm.nextThreshold !== null ? row('Cost of crossing it (one year, lump sum)', fmt.money(irm.nextTierAnnualIncrease, true)) : null)),
          irm.enrolledCount === 0 ? h('p', { class: 'muted small' }, 'Nobody on this return is enrolled in Medicare in ' + irm.premiumYear + ' based on the birth years entered, so this year\'s income does not affect premiums. Check that birth years are filled in on Setup.') : null));
      }
      el.appendChild(h('p', { class: 'muted small' }, 'This tab shows the cost of a conversion you choose. It does not recommend an amount, project future years, or model lifetime tax.'));
      function row(a, b) { return h('tr', null, h('th', null, a), h('td', { class: 'v' }, b)); }
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
