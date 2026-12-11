/* Tax tables tab: every constant, editable in place, with its source and as-of date.
 * Edits are stored as a full edited copy of the year config (an override) in this browser. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common, T = TA.tables, S = TA.storage;
  TA.tabs = TA.tabs || {};

  function toJsFile(cfg) {
    return '// Tax year ' + cfg.year + ' constants, exported from the Tax tables tab on ' + new Date().toISOString().slice(0, 10) + '.\n' +
      '// To make these the shipped values, replace tax-years/' + cfg.year + '.js with this file (see README).\n' +
      '(globalThis.TAX_YEARS = globalThis.TAX_YEARS || {})["' + cfg.year + '"] =\n' + JSON.stringify(cfg, null, 2) + '\n;\n';
  }

  TA.tabs.tables = {
    title: 'Tax tables',
    render: function (el, api) {
      var h = api.h, st = api.state, year = st.year;
      var cfg = api.cfg();
      var edited = !!st.overrides[year];
      el.appendChild(h('h2', null, 'Tax tables for ' + year));
      el.appendChild(h('p', { class: 'lead' }, 'Every rate, bracket and threshold the calculations use lives here, with where it came from. Edits apply immediately and are saved in this browser. Blank (missing) values are highlighted; anything that needs them is not computed rather than guessed.'));

      var findingsBox = h('div', { class: 'findings' });
      var statusSel = h('select', { 'aria-label': 'Year status', on: { change: function (e) { edit(function (c) { c.status = e.target.value; }, true); } } },
        ['scaffold', 'unreconciled', 'verified', 'validation-only'].map(function (s) { return h('option', { value: s, selected: s === cfg.status ? 'selected' : null }, s); }));
      el.appendChild(h('div', { class: 'card' },
        h('div', { class: 'row' }, h('span', { class: 'badge badge-' + cfg.status }, cfg.status), h('label', null, 'Status ', statusSel),
          edited ? h('span', { class: 'badge badge-edited' }, 'edited in this browser') : h('span', { class: 'muted small' }, 'shipped values')),
        cfg.statusNote ? h('p', { class: 'muted small' }, cfg.statusNote) : null,
        h('div', { class: 'row' },
          h('button', { type: 'button', on: { click: function () { var f = T.validate(api.cfg()); showFindings(findingsBox, f, h); } } }, 'Validate'),
          h('button', { type: 'button', on: { click: function () { S.download(year + '.js', toJsFile(api.cfg()), 'text/javascript'); } } }, 'Export year config'),
          api.fileButton('Import year config', function (text) {
            var c = S.parseYearConfig(text);
            if (api.years.indexOf(c.year) === -1) throw new Error('This file is for ' + c.year + '. This copy of the tool has no ' + c.year + ' slot: add tax-years/' + c.year + '.js and a script line in index.html (README, "Adding a new year").');
            var f = T.validate(c);
            if (!root.confirm('Apply the imported ' + c.year + ' config? Validation found ' + f.length + ' issue(s)' + (f.length ? ' (they will be listed)' : '') + '.')) return;
            if (c.year !== year) api.selectYear(c.year);
            api.setOverride(c); api.render();
            if (f.length) setTimeout(function () { var b = document.querySelector('.findings'); if (b) showFindings(b, f, h); }, 0);
          }),
          h('button', { type: 'button', class: edited ? 'danger' : null, disabled: edited ? null : 'disabled', on: { click: function () {
            if (!root.confirm('Discard your edits to ' + year + ' and restore the shipped values?')) return;
            api.setOverride(null); api.render();
          } } }, 'Reset to shipped values')),
        findingsBox));

      function edit(mutator, rerender) {
        var c = T.clone(api.cfg());
        mutator(c);
        api.setOverride(c);
        if (rerender) api.render(); else api.refreshSummary();
      }

      T.GROUPS.forEach(function (g, gi) {
        var card = h('details', { class: 'card section tgroup', open: gi < 2 ? 'open' : null }, h('summary', null, h('h3', null, (gi + 1) + '. ' + g.title)));
        g.paths.forEach(function (p) {
          var grp = C.get(cfg, p);
          if (!grp) { card.appendChild(h('div', { class: 'alert error small' }, p + ' is missing from this config.')); return; }
          card.appendChild(groupEditor(h, p, grp, edit));
        });
        el.appendChild(card);
      });
    }
  };

  function showFindings(box, f, h) {
    box.innerHTML = '';
    if (!f.length) { box.appendChild(h('div', { class: 'alert ok small' }, 'Validate found no issues.')); return; }
    box.appendChild(h('div', { class: 'alert warn small' }, h('strong', null, f.length + ' finding(s):'), h('ul', null, f.map(function (x) { return h('li', null, h('code', null, x.path), ' — ', x.message); }))));
  }

  var LABELS = {
    single: 'Single', mfj: 'Married jointly', self: 'Self-only', family: 'Family', amountPerPerson: 'Amount per person', qualifyingAge: 'Qualifying age',
    phaseOutRate: 'Phase-out rate', phaseOutStart: 'Phase-out starts (MAGI)', cap: 'Cap', floor: 'Floor', itemizerFloorPct: 'Itemizer floor (share of AGI)',
    nonItemizer: 'Non-itemizer cash deduction', agiLimitCashPct: 'Cash gift AGI limit', agiLimitNonCashPct: 'Non-cash gift AGI limit',
    nonCashWarn8283: 'Form 8283 warning above', nonCashWarnAppraisal: 'Appraisal warning above', floorPct: 'Floor (share of AGI)',
    mileageRates: 'Medical mileage rate per mile [period, rate]', ltcAgeCaps: 'Long-term care premium caps [age up to, cap]', rate: 'Rate', threshold: 'Threshold',
    base1: 'First base amount', base2: 'Second base amount', tier1Rate: 'First tier rate', tier2Rate: 'Second tier rate', limit: 'Limit', catchUp: 'Catch-up',
    catchUpAge: 'Catch-up age', annualLimit: 'Annual loss limit', maxIncome: 'Table applies below', zeroBelow: 'Zero tax at or below', inclusiveUpper: 'Rows are "over X, not over Y"',
    midpointOffset: 'Midpoint offset', bands: 'Row bands [starting at, width]', exemptions: 'Exemptions', perDependent: 'Per dependent',
    medicalFloorPct: 'Medical floor (share of federal AGI)', charitableFloorPct: 'Charitable floor', socialSecuritySubtractPct: 'Social Security subtracted (share)',
    capitalGainSubtractPct: 'Capital gain subtracted (share)', includesLocalTax: 'Credit includes local (city) tax', safeHarborCurrentPct: 'Safe harbor, current year',
    safeHarborPriorPct: 'Safe harbor, prior year', safeHarborPriorHighPct: 'Safe harbor, prior year (high income)', highIncomeAgi: 'High-income prior-year AGI over',
    minimumUnderpayment: 'No penalty if under', periodEndMonths: 'Period end months', annualizationFactors: 'Annualization factors', annualizedPcts: 'Annualized percentages',
    dueDates: 'Due dates', penaltyEndDate: 'Penalty computed through', underpaymentRates: 'Underpayment interest rates [from date, rate]', penaltyRates: 'Penalty rates [from date, rate]',
    filingThreshold: 'Must file if Missouri income over', standardWorkYear: 'Standard work year (days)', tiers: 'Tiers', chart: 'Tax chart [over, rate, base tax]',
    premiumYear: 'Premium year', lookbackYears: 'Lookback years'
  };
  var COLS = {
    'irmaa.tiers': ['MAGI over (single)', 'MAGI over (joint)', 'Part B monthly', 'Part D monthly'],
    'missouri.brackets.chart': ['Income over', 'Rate', 'Base tax'],
    'missouri.federalTaxDeduction.tiers': ['Missouri AGI at least', 'Percent deductible']
  };

  function groupEditor(h, path, grp, edit) {
    var box = h('div', { class: 'group' });
    var meta = h('div', { class: 'meta' },
      h('div', { class: 'field wide' }, h('label', null, 'Source'), h('input', { type: 'text', value: grp.source || '', class: grp.source ? '' : 'missing', on: { change: function (e) { edit(function (c) { C.get(c, path).source = e.target.value; }); } } })),
      h('div', { class: 'field' }, h('label', null, 'As of'), h('input', { type: 'date', value: grp.asOf || '', class: grp.asOf ? '' : 'missing', on: { change: function (e) { edit(function (c) { C.get(c, path).asOf = e.target.value || null; }); } } })),
      h('div', { class: 'field check' }, h('input', { type: 'checkbox', id: 'v-' + path, checked: !!grp.verified, on: { change: function (e) { edit(function (c) { C.get(c, path).verified = e.target.checked; }, true); } } }),
        h('label', { for: 'v-' + path }, 'Verified against the primary source')));
    box.appendChild(h('div', { class: 'group-head' }, h('code', null, path), grp.verified ? h('span', { class: 'badge badge-verified' }, 'verified') : h('span', { class: 'badge badge-unverified' }, 'unverified')));
    box.appendChild(meta);
    if (grp.note) box.appendChild(h('p', { class: 'muted small' }, grp.note));
    var body = h('div', { class: 'grid' });
    Object.keys(grp).forEach(function (k) {
      if (T.META.indexOf(k) !== -1) return;
      body.appendChild(valueEditor(h, path + '.' + k, k, grp[k], edit));
    });
    box.appendChild(body);
    return box;
  }

  function parseCell(text, wasString) {
    if (wasString) return text;
    var t = String(text).trim();
    if (t === '') return null;
    var n = Number(t.replace(/[$,\s]/g, ''));
    return isFinite(n) ? n : null;
  }

  function cellInput(h, value, onChange, opts) {
    opts = opts || {};
    var isStr = typeof value === 'string' || opts.string;
    return h('input', { type: 'text', inputmode: isStr ? null : 'decimal', class: (isStr ? '' : 'num ') + (value === null || value === undefined ? 'missing' : ''),
      value: value === null || value === undefined ? '' : String(value), 'aria-label': opts.label || 'value',
      on: { change: function (e) { onChange(parseCell(e.target.value, isStr)); } } });
  }

  function valueEditor(h, fullPath, key, value, edit) {
    var label = LABELS[key] || key;
    function set(v, rerender) { edit(function (c) { T.setPath(c, fullPath, v); }, rerender); }
    if (typeof value === 'boolean') {
      return h('div', { class: 'field check' }, h('input', { type: 'checkbox', id: 'c-' + fullPath, checked: value, on: { change: function (e) { set(e.target.checked); } } }), h('label', { for: 'c-' + fullPath }, label));
    }
    if (Array.isArray(value)) {
      if (value.length && Array.isArray(value[0])) return arrayTable(h, fullPath, label, value, edit);
      return h('div', { class: 'field wide' }, h('label', null, label), h('div', { class: 'row' }, value.map(function (v, i) {
        return cellInput(h, v, function (nv) { edit(function (c) { C.get(c, fullPath)[i] = nv; }); }, { string: typeof v === 'string' || /dueDates|EndDate/.test(fullPath), label: label + ' ' + (i + 1) });
      })));
    }
    if (value && typeof value === 'object') {
      return h('div', { class: 'field wide sub' }, h('label', null, label), h('div', { class: 'row' }, Object.keys(value).map(function (k2) {
        return h('label', { class: 'inline' }, (LABELS[k2] || k2) + ' ', cellInput(h, value[k2], function (nv) { edit(function (c) { C.get(c, fullPath)[k2] = nv; }); }, { label: label + ' ' + k2 }));
      })));
    }
    var isStr = typeof value === 'string' || /Date$/.test(key) || fullPath.indexOf('Labels') !== -1 || fullPath.indexOf('formLines') !== -1;
    return h('div', { class: 'field' + (isStr && String(value || '').length > 30 ? ' wide' : '') }, h('label', null, label), cellInput(h, value, function (nv) { set(nv); }, { string: isStr, label: label }));
  }

  function arrayTable(h, fullPath, label, rows, edit) {
    var cols = COLS[fullPath.replace(/\.(single|mfj)$/, '')] || COLS[fullPath];
    var width = rows[0].length;
    var bracketish = /Brackets|brackets|chart|tiers|bands|Rates|Caps|penaltyRates|mileageRates/.test(fullPath);
    var head = cols || (width === 2 && /Brackets|brackets/.test(fullPath) ? ['Taxable income over', 'Rate'] : null);
    return h('div', { class: 'field wide' }, h('label', null, label),
      h('div', { class: 'table-scroll' }, h('table', { class: 'edit' },
        head ? h('thead', null, h('tr', null, head.map(function (x) { return h('th', null, x); }).concat(bracketish ? [h('th', null, '')] : []))) : null,
        h('tbody', null, rows.map(function (row, i) {
          return h('tr', null, row.map(function (v, j) {
            return h('td', null, cellInput(h, v, function (nv) { edit(function (c) { C.get(c, fullPath)[i][j] = nv; }); }, { string: typeof v === 'string', label: label + ' row ' + (i + 1) + ' col ' + (j + 1) }));
          }), bracketish ? h('td', null, h('button', { type: 'button', class: 'small', 'aria-label': 'Remove row', on: { click: function () { edit(function (c) { C.get(c, fullPath).splice(i, 1); }, true); } } }, '✕')) : null);
        })))),
      bracketish ? h('button', { type: 'button', class: 'small', on: { click: function () { edit(function (c) { var a = C.get(c, fullPath); a.push(a[a.length - 1].map(function (x) { return typeof x === 'string' ? '' : null; })); }, true); } } }, '+ Add row') : null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
