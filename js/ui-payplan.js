/* Payment planner tab: a dated log of dividends received, a projection of the rest of the year,
 * and what to pay next toward federal and Kansas estimated tax. All arithmetic is in
 * engine-payplan.js; this file only collects the log and shows the result. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;
  TA.tabs = TA.tabs || {};

  function pad(n) { return String(n).padStart(2, '0'); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  TA.tabs.payplan = {
    title: 'Payment planner',
    render: function (el, api) {
      var h = api.h, fmt = api.fmt, st = api.state, inp = st.input, cfg = api.cfg();
      var asOf = st.ui.payAsOf || todayIso();
      var norm = C.normalizeInput(api.fullInput());

      el.appendChild(h('h2', null, 'Payment planner'));
      el.appendChild(h('p', { class: 'lead' }, 'Log each dividend as it arrives. The tool projects the rest of the year, runs your whole return on the projected income (including any Roth conversion on the Income tab), and says what to pay next toward federal and Kansas estimated tax. Enter the estimated payments you have already made, with the dates you paid them, on the Income tab.'));

      el.appendChild(h('div', { class: 'grid' }, api.field({ id: 'payAsOf', label: 'Plan as of', type: 'date', get: function () { return asOf; },
        set: function (v) { api.setUi('payAsOf', v || null); }, note: 'Today by default. Installments due on or after this date are "next".' })));

      el.appendChild(logCard(api, norm));

      var plan;
      try { plan = TA.enginePayplan.compute(api.fullInput(), cfg, asOf); }
      catch (e) { el.appendChild(h('div', { class: 'alert error' }, 'The plan could not be computed: ' + (e && e.message))); return; }
      if (!plan.fed) { el.appendChild(h('div', { class: 'alert warn' }, 'The plan could not be computed' + ((plan.missing && plan.missing.length) ? '. Missing: ' + plan.missing.map(function (m) { return m.path; }).join(', ') : '.'))); return; }

      plan.warnings.filter(function (w) { return w.source === undefined && (w.level === 'error' || w.level === 'warn' || w.code === 'div-log-empty'); })
        .forEach(function (w) { el.appendChild(h('div', { class: 'alert ' + (w.level === 'error' ? 'error' : w.level === 'warn' ? 'warn' : 'info') }, w.message)); });

      el.appendChild(dividendCard(api, plan));
      el.appendChild(returnCard(api, 'Federal', plan.fed, plan, cfg, 'federal.estimatedTax'));
      if (plan.ks) el.appendChild(returnCard(api, 'Kansas', plan.ks, plan, cfg, 'kansas.estimatedTax'));
      if (plan.saltTip && plan.saltTip.extraPayment > 0.5) {
        var t = plan.saltTip;
        el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Kansas payments before December 31 lower your federal tax'),
          h('p', null, 'Kansas income tax you pay during ' + plan.year + ' is part of this year\'s state-and-local-tax deduction, whichever year it is for. ' + fmt.money(t.counted) + ' is counted so far. Paying the projected Kansas balance (' + fmt.money(t.extraPayment) + ' more) before December 31 would ' +
            (t.federalSaving > 0.5 ? 'cut projected federal tax by about ' + fmt.money(t.federalSaving) + ', moving the SALT deduction from ' + fmt.money(t.deductionBefore) + ' to ' + fmt.money(t.deductionAfter) + ' (cap ' + fmt.money(t.cap) + ').' : 'not change your federal tax, because the standard deduction still wins or the SALT cap is already reached.')),
          h('p', { class: 'muted small' }, 'You owe the Kansas balance by the filing deadline anyway, so this only moves the payment earlier. Payments dated January 1 or later count toward next year, and a payment with no date is not counted.')));
      }
      el.appendChild(h('div', { class: 'card note' }, h('p', { class: 'muted small' }, 'This is a planning estimate, not tax advice. The projection assumes the rest of your income is as entered on the Income tab. "Annualized" amounts need Form 2210 Schedule AI (federal) or Schedule K-210 (Kansas) when you file; TurboTax asks for them. Re-run this after each dividend or payment.')));
    }
  };

  function logCard(api, norm) {
    var h = api.h, fmt = api.fmt, inp = api.state.input;
    var log = inp.divLog || [];
    var proj = norm.divProj;
    var names = norm.holdings.map(function (x) { return x.name; }).filter(Boolean);
    if (C.dividendEntry(inp) === 'simple') {
      return h('div', { class: 'card' }, h('h3', null, 'Dividends received'),
        h('p', { class: 'muted' }, 'Dividends are entered as simple totals, so the plan uses those yearly figures. To log payments as they arrive and project the year from them, choose "By holding" under Dividends on the Income tab.'));
    }
    var card = h('div', { class: 'card' }, h('h3', null, 'Dividends received'),
      h('p', { class: 'muted small' }, 'Ordinary is 1099-DIV box 1a (it includes the qualified part, box 1b). Use the holding names from the Income tab; a holding with log entries takes its projected yearly total from here, and holdings with no entries keep the yearly figure you typed there. Dividends dated after the plan date count as already scheduled. Leave Qualified blank to use that holding\'s percentage from the Income tab; type 0 if none of it is qualified.'));
    if (names.length) card.appendChild(h('datalist', { id: 'div-holdings' }, names.map(function (n) { return h('option', { value: n }); })));
    var upd = function (i, k, v) { api.setDeep(function (s) { s.divLog = s.divLog || []; s.divLog[i][k] = v; }); };
    var body = h('tbody', null, log.map(function (e, i) {
      return h('tr', null,
        h('td', null, h('input', { type: 'date', value: e.date || '', 'aria-label': 'Date received', on: { change: function (ev) { upd(i, 'date', ev.target.value); api.render(); } } })),
        h('td', null, h('input', { type: 'text', list: 'div-holdings', value: e.name || '', 'aria-label': 'Holding', on: { input: function (ev) { upd(i, 'name', ev.target.value); }, change: function () { api.render(); } } })),
        ['ordinary', 'qualified'].map(function (k) {
          /* a typed 0 in Qualified must stay visible: blank means "use the holding's percentage" */
          var shown = k === 'qualified' ? (C.isBlank(e[k]) ? '' : String(e[k])) : (e[k] ? String(e[k]) : '');
          return h('td', null, h('input', { type: 'text', inputmode: 'decimal', class: 'num money', value: shown, placeholder: k === 'qualified' ? 'auto' : '0', 'aria-label': k === 'ordinary' ? 'Ordinary dividends' : 'Qualified dividends',
            on: { input: function (ev) { upd(i, k, ev.target.value); }, change: function () { api.render(); } } }));
        }),
        h('td', null, h('button', { type: 'button', on: { click: function () { api.setDeep(function (s) { s.divLog.splice(i, 1); }, { rerender: true }); } } }, 'Remove')));
    }));
    if (log.length) card.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'edit' },
      h('thead', null, h('tr', null, [['Date received', 'div.date'], ['Holding', 'div.name'], ['Ordinary', 'div.ordinary'], ['Qualified', 'div.qualified'], ['', null]].map(function (x) { return h('th', null, x[0], x[1] ? TA.help.icon(x[1], x[0]) : null); }))), body)));
    card.appendChild(h('div', { class: 'row' }, h('button', { type: 'button', on: { click: function () {
      api.setDeep(function (s) { s.divLog = s.divLog || []; s.divLog.push({ date: '', name: '', ordinary: '', qualified: '' }); }, { rerender: true });
    } } }, '+ Add dividend')));
    card.appendChild(h('div', { class: 'grid' },
      api.field({ id: 'divMode', label: 'Rest of the year', type: 'select', options: [['pace', 'Same pace as so far'], ['none', 'Nothing more expected'], ['manual', 'I will enter what to expect']],
        get: function () { return proj.mode; }, set: function (v) { api.setDeep(function (s) { s.divProj = Object.assign({ remOrdinary: '', remQualified: '' }, s.divProj, { mode: v }); }, { rerender: true }); },
        note: 'Pace scales what has arrived to a full year and never goes below what is logged.' }),
      proj.mode === 'manual' ? api.field({ id: 'divRemO', label: 'Ordinary still expected', type: 'money', get: function () { return inp.divProj && inp.divProj.remOrdinary; },
        set: function (v) { api.setDeep(function (s) { s.divProj = Object.assign({ mode: 'manual', remQualified: '' }, s.divProj, { remOrdinary: v }); }); }, rerender: true }) : null,
      proj.mode === 'manual' ? api.field({ id: 'divRemQ', label: 'of which qualified', type: 'money', get: function () { return inp.divProj && inp.divProj.remQualified; },
        set: function (v) { api.setDeep(function (s) { s.divProj = Object.assign({ mode: 'manual', remOrdinary: '' }, s.divProj, { remQualified: v }); }); }, rerender: true }) : null));
    return card;
  }

  function dividendCard(api, plan) {
    var h = api.h, fmt = api.fmt, d = plan.dividends;
    var rows = d.rows.map(function (r) {
      return h('tr', null, h('td', null, r.name), h('td', { class: 'v' }, fmt.money(r.receivedOrdinary)), h('td', { class: 'v' }, fmt.money(r.scheduledOrdinary)),
        h('td', { class: 'v strong' }, fmt.money(r.annualOrdinary)), h('td', { class: 'v' }, fmt.money(r.annualQualified)));
    });
    var card = h('div', { class: 'card' }, h('h3', null, 'Projected ' + plan.year + ' dividends'));
    if (!rows.length) { card.appendChild(h('p', { class: 'muted' }, 'Nothing logged yet. The yearly dividend figures on the Income tab are used as they are.')); return card; }
    card.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'lines' },
      h('thead', null, h('tr', null, ['Holding', 'Received to date', 'Scheduled later', 'Projected ordinary', 'Projected qualified'].map(function (x) { return h('th', null, x); }))), h('tbody', null, rows),
      h('tfoot', null, h('tr', { class: 'strong' }, h('td', null, 'Logged holdings'), h('td', { class: 'v' }, fmt.money(d.receivedOrdinary)), h('td', { class: 'v' }, fmt.money(d.scheduledOrdinary)),
        h('td', { class: 'v' }, fmt.money(d.rows.reduce(function (a, r) { return a + r.annualOrdinary; }, 0))), h('td', { class: 'v' }, fmt.money(d.rows.reduce(function (a, r) { return a + r.annualQualified; }, 0))))))));
    card.appendChild(h('p', { class: 'muted small' }, 'All ordinary dividends in the projected return, including holdings you have not logged: ' + fmt.money(d.annualOrdinary) + ' (qualified ' + fmt.money(d.annualQualified) + '). Day ' + d.elapsedDays + ' of ' + d.yearDays + '.'));
    card.appendChild(h('div', { class: 'row' }, h('button', { type: 'button', on: { click: function () {
      api.setDeep(function (s) {
        s.holdings = s.holdings || [];
        d.rows.forEach(function (r) {
          var key = String(r.name).trim().toLowerCase(), hit = null;
          s.holdings.forEach(function (x) { if (!hit && String(x.name || '').trim().toLowerCase() === key) hit = x; });
          if (!hit) { hit = { name: r.name, ordinary: '', qualified: '', capGainDist: '', usgoPct: '', treasuryFund: false }; s.holdings.push(hit); }
          hit.ordinary = String(Math.round(r.annualOrdinary * 100) / 100);
          /* keep the row's own $ / % choice */
          hit.qualified = hit.qualMode === 'pct' ? String(r.annualOrdinary > 0 ? Math.round(r.annualQualified / r.annualOrdinary * 1e6) / 1e4 : 0) : String(Math.round(r.annualQualified * 100) / 100);
        });
      }, { rerender: true });
    } } }, 'Copy projected yearly totals to the Income tab')));
    return card;
  }

  function returnCard(api, label, R, plan, cfg, cfgPath) {
    var h = api.h, fmt = api.fmt;
    var P = function (x) { return fmt.pct(x, 0); };
    var labels = { 'current-90': P(C.get(cfg, cfgPath + '.safeHarborCurrentPct')) + ' of this year\'s tax', 'prior-100': P(C.get(cfg, cfgPath + '.safeHarborPriorPct')) + ' of last year\'s tax' };
    if (label === 'Federal') labels['prior-110'] = P(C.get(cfg, cfgPath + '.safeHarborPriorHighPct')) + ' of last year\'s tax (prior AGI over the threshold)';
    var method = R.recommend === 'annualized' ? 'annualized income method' + (label === 'Federal' ? ' (Form 2210 Schedule AI)' : ' (Schedule K-210)') : 'regular method';
    var card = h('div', { class: 'card' }, h('h3', null, label + ' estimated tax'));
    if (R.estimatesRequired === false) {
      card.appendChild(h('div', { class: 'alert ok' }, 'No ' + label + ' estimates are required: ' + (R.noPenaltyReason || 'the balance is under the threshold') + ' Projected tax ' + fmt.money(R.projectedTax) + '.'));
      return card;
    }
    if (R.nextPayment === null) {
      card.appendChild(h('div', { class: 'alert info' }, 'Every ' + label + ' installment date for ' + plan.year + ' has passed. The balance to pay with your return, after the payments entered, is ' + fmt.money(R.coverAll) + '.'));
    } else {
      card.appendChild(h('div', { class: 'cards' },
        stat(h, 'Pay by ' + R.nextDue + ' to avoid a penalty', fmt.money(R.nextPayment), 'Using the ' + method),
        stat(h, 'Pay this much to owe nothing at filing', fmt.money(R.coverAll), 'Projected tax less everything paid'),
        stat(h, 'Projected ' + plan.year + ' tax', fmt.money(R.projectedTax), 'Required to avoid a penalty: ' + fmt.money(R.requiredAnnual))));
    }
    var kv = [['Projected ' + plan.year + ' tax', R.projectedTax], ['Lowest safe harbor (required for the year)', R.requiredAnnual], ['Which safe harbor binds', labels[R.binding] || R.binding],
      ['Estimates paid so far', R.estimatesPaid]];
    if (R.withholding) kv.push(['Withholding (counted as paid evenly)', R.withholding]);
    kv.push(['Projected penalty, regular method, payments as entered', R.penaltyRegular], ['Projected penalty, annualized method, payments as entered', R.penaltyAnnualized]);
    card.appendChild(h('table', { class: 'kv' }, h('tbody', null, kv.map(function (x) { return h('tr', null, h('th', null, x[0]), h('td', { class: 'v' }, typeof x[1] === 'number' ? fmt.money(x[1], x[0].indexOf('penalty') !== -1) : x[1])); }))));
    card.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'lines' },
      h('thead', null, h('tr', null, ['Due', 'Required to date (regular)', 'Required to date (annualized)', 'Paid by then', 'Still short (regular)', 'Still short (annualized)'].map(function (x) { return h('th', null, x); }))),
      h('tbody', null, R.rows.map(function (r) {
        return h('tr', { class: r.past ? 'muted' : (R.nextDue === r.due ? 'strong' : null) }, h('td', null, r.due + (r.past ? ' (past)' : '')), h('td', { class: 'v' }, fmt.money(r.requiredRegular)), h('td', { class: 'v' }, fmt.money(r.requiredAnnualized)),
          h('td', { class: 'v' }, fmt.money(r.paid)), h('td', { class: 'v' }, fmt.money(r.shortRegular)), h('td', { class: 'v' }, fmt.money(r.shortAnnualized)));
      })))));
    card.appendChild(h('p', { class: 'muted small' }, 'Amounts are cumulative: the "next" payment also covers any earlier installment that is still short. Penalties shown assume no further payment, so they fall as you pay.'));
    return card;
  }

  function stat(h, t, b, s) { return h('div', { class: 'stat' }, h('div', { class: 'stat-title' }, t), h('div', { class: 'stat-big' }, b), h('div', { class: 'stat-sub' }, s)); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
