/* KCMO earnings tax tab: RD-109 / RD-109NR line values from typed day counts. There is no day
 * log; the filer keeps and supports his own day counts. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  TA.tabs = TA.tabs || {};

  TA.tabs.kcmo = {
    title: 'KCMO earnings tax',
    render: function (el, api) {
      var h = api.h, fmt = api.fmt, st = api.state, r = st.result;
      var k = r && r.kcmo;
      el.appendChild(h('h2', null, 'Kansas City, Missouri earnings tax refund (RD-109 / RD-109NR)'));
      if (!k) { el.appendChild(h('div', { class: 'alert error' }, 'KCMO could not be computed' + (r && r.missing.length ? ': missing ' + r.missing.map(function (m) { return m.path; }).join(', ') : '.'))); return; }

      el.appendChild(h('div', { class: 'alert info small' }, 'File electronically through the city\'s Quick Tax portal by the federal filing deadline; late refund requests are denied. This tab turns your day counts into the line values to type in. It does not track or log individual days and does not produce a filable form: keep your own records of the days and attach whatever the city asks for. Confirm the current RD-109NR line structure with the Revenue Division before filing.'));

      el.appendChild(h('div', { class: 'card section' }, h('h3', null, 'Your numbers'),
        h('div', { class: 'grid' },
          api.field({ key: 'localWagesKCMO', label: 'Local wages, KCMO', type: 'money', source: 'W-2 box 18', rerender: true }),
          api.field({ key: 'kcmoWithheld', label: 'KCMO earnings tax withheld', type: 'money', source: 'W-2 box 19', rerender: true }),
          api.field({ key: 'kcmoDaysWorked', label: 'Total days worked everywhere', type: 'int', source: 'RD-109NR line 1', note: 'Leave days are not included. A standard work year is ' + k.standardWorkYear + ' days.', rerender: true }),
          api.field({ key: 'kcmoDaysOutside', label: 'Whole days worked outside the city', type: 'int', source: 'RD-109NR line 2', note: 'Days worked from home outside the city count. Any day with work inside the city, however brief, does not.', rerender: true })),
        h('p', { class: 'muted small' }, 'Count the days for the same period W-2 box 18 covers. If box 18 shows only the months after withholding began, count only those months; if it shows the full year, count the full year. If you worked inside the city before withholding began, you may owe rather than be owed.')));

      var nr = k.rd109nr, rd = k.rd109;
      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Refund calculation'),
        h('div', { class: 'cards' },
          stat('Days worked everywhere', String(nr.line1)), stat('Whole days outside the city', String(nr.line2)), stat('Outside share', fmt.pct(nr.line3, 2)),
          stat(k.refund >= 0 ? 'Refund' : 'Balance due', fmt.money(Math.abs(k.refund), true))),
        h('p', { class: 'muted small' }, 'The earnings tax that is not refunded (' + fmt.money(k.creditableTax, true) + ') is passed to the Kansas return automatically as part of the K-40 line 13 credit.')));

      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'RD-109NR line values (for Quick Tax)'),
        h('table', { class: 'lines' }, h('tbody', null,
          r3('Line 1', 'Total days worked everywhere', String(nr.line1)), r3('Line 2', 'Whole days worked outside Kansas City, Missouri', String(nr.line2)),
          r3('Line 3', 'Percentage of days worked outside the city (line 2 ÷ line 1)', fmt.pct(nr.line3, 2)),
          r3('Line 4', 'Wages subject to the earnings tax', fmt.money(nr.line4, true)), r3('Line 5', 'Nonresident adjustment (line 4 × line 3), carried to RD-109', fmt.money(nr.line5, true)))),
        h('h3', null, 'RD-109 line values'),
        h('table', { class: 'lines' }, h('tbody', null,
          r3('', 'Total taxable wages', fmt.money(rd.taxableWages, true)), r3('', 'Less nonresident adjustment (RD-109NR line 5)', fmt.money(rd.nonresidentAdjustment, true)),
          r3('', 'Net taxable wages', fmt.money(rd.netTaxable, true)), r3('', 'Tax at ' + fmt.pct(rd.rate, 2), fmt.money(rd.taxDue, true)),
          r3('', 'Less earnings tax withheld', fmt.money(rd.withheld, true)), r3('', rd.refund >= 0 ? 'Refund' : 'Balance due', fmt.money(Math.abs(rd.refund), true)))),
        h('p', { class: 'muted small' }, 'Line numbers follow the form structure described in the city\'s instructions; confirm against the current Quick Tax screens.')));

      function stat(t, b) { return h('div', { class: 'stat' }, h('div', { class: 'stat-title' }, t), h('div', { class: 'stat-big' }, b)); }
      function r3(a, b, c) { return h('tr', null, h('td', { class: 'form' }, a), h('td', null, b), h('td', { class: 'v' }, c)); }
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
