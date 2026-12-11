/* KCMO earnings tax tab: RD-109 / RD-109NR values, day log (month grid + table), pattern
 * prefill, CSV export, and the five-part documentation packet. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common, K = TA.engineKcmo;
  TA.tabs = TA.tabs || {};

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var SHORT = { office: 'Office', travelIn: 'Trv in', remote: 'Remote', travelOut: 'Trv out', leave: 'Leave' };
  var EVIDENCE = ['Outlook calendar', 'Parking receipt', 'Expense report', 'Mileage log', 'HR letter', 'Other'];
  var BASIS = [['contemporaneous', 'Contemporaneous'], ['reconstructed-outlook', 'Reconstructed from Outlook'], ['reconstructed-memory', 'Reconstructed from memory']];
  var CYCLE = [null, 'office', 'remote', 'travelOut', 'travelIn', 'leave'];

  function basisLabel(v) { var b = BASIS.filter(function (x) { return x[0] === v; })[0]; return b ? b[1] : (v || ''); }

  TA.tabs.kcmo = {
    title: 'KCMO earnings tax',
    render: function (el, api) {
      var h = api.h, fmt = api.fmt, st = api.state, r = st.result;
      var year = st.year, inp = st.input;
      var k = r && r.kcmo;
      el.appendChild(h('h2', { class: 'no-print-packet' }, 'Kansas City, Missouri earnings tax refund (RD-109 / RD-109NR)'));
      if (!k) { el.appendChild(h('div', { class: 'alert error' }, 'KCMO could not be computed' + (r && r.missing.length ? ': missing ' + r.missing.map(function (m) { return m.path; }).join(', ') : '.'))); return; }
      var kc = inp.kcmo || {};
      function setK(key, v, rer) { api.setDeep(function (s) { s.kcmo = s.kcmo || {}; s.kcmo[key] = v; }, { rerender: rer }); }

      el.appendChild(h('div', { class: 'alert info small no-print-packet' }, 'File electronically through the city\'s Quick Tax portal by the federal filing deadline — late refund requests are denied. This tab gives the line values to type in and the documentation to attach; it does not produce a filable form. Confirm the current RD-109NR line structure with the Revenue Division before filing.'));

      /* Settings */
      var setCard = h('details', { class: 'card section no-print-packet', open: (!kc.employeeName ? 'open' : null) }, h('summary', null, h('h3', null, 'Employee, employer and box 18')),
        h('div', { class: 'grid' },
          kfield('employeeName', 'Employee name'), kfield('jobTitle', 'Job title'), kfield('employerName', 'Employer name'), kfield('employerAddress', 'Employer address'),
          kfield('officeAddress', 'KCMO office address (inside city limits)'),
          api.field({ id: 'kcBox18', label: 'W-2 box 18 (local wages) covers', type: 'select', options: [['full', 'The full year'], ['partial', 'Only part of the year (from the withholding start date)']],
            get: function () { return kc.box18Mode || 'full'; }, set: function (v) { setK('box18Mode', v, true); } }),
          api.field({ id: 'kcStart', label: 'Date KCMO withholding began (if mid-year)', type: 'date', get: function () { return kc.partialStart || ''; }, set: function (v) { setK('partialStart', v, true); } }),
          api.field({ key: 'localWagesKCMO', label: 'Local wages, KCMO', type: 'money', source: 'W-2 box 18', rerender: true }),
          api.field({ key: 'kcmoWithheld', label: 'KCMO earnings tax withheld', type: 'money', source: 'W-2 box 19', rerender: true })),
        h('p', { class: 'muted small' }, 'Check box 18 against your full-year salary. If it is the full year, use full-year day counts (remote days before you returned to the office raise the out-of-city share). If it covers only the months after withholding began, use day counts from that date only.'));
      function kfield(key, label) { return api.field({ id: 'kc-' + key, label: label, type: 'text', get: function () { return kc[key] || ''; }, set: function (v) { setK(key, v); } }); }
      el.appendChild(setCard);

      /* Results */
      var ch = k.chosen;
      var res = h('div', { class: 'card no-print-packet' }, h('h3', null, 'Refund calculation (' + (k.mode === 'partial' ? 'partial-year, from ' + k.partial.from : 'full year') + ')'),
        h('div', { class: 'cards' },
          stat('Days worked everywhere', ch.rd109nr.line1), stat('Whole days outside the city', ch.rd109nr.line2), stat('Outside share', fmt.pct(ch.rd109nr.line3, 2)),
          stat(k.refund >= 0 ? 'Refund' : 'Balance due', fmt.money(Math.abs(k.refund), true))));
      if (k.partial) {
        res.appendChild(h('table', { class: 'lines' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', { class: 'v' }, 'Full-year counts'), h('th', { class: 'v' }, 'Partial-year counts (from ' + k.partial.from + ')'))),
          h('tbody', null,
            cmpRow('Days worked', k.full.rd109nr.line1, k.partial.rd109nr.line1, 'n'), cmpRow('Days outside the city', k.full.rd109nr.line2, k.partial.rd109nr.line2, 'n'),
            cmpRow('Outside share', k.full.rd109nr.line3, k.partial.rd109nr.line3, 'p'), cmpRow('Refund (balance if negative)', k.full.rd109.refund, k.partial.rd109.refund, 'm'))));
        res.appendChild(h('p', null, 'Difference (partial − full): ', h('strong', null, fmt.money(k.modeDifference, true)), '. Use the method that matches what box 18 actually reports.'));
      }
      res.appendChild(h('p', { class: 'muted small' }, 'The earnings tax that is not refunded (' + fmt.money(k.creditableTax, true) + ') is passed to the Kansas return automatically as part of the K-40 line 13 credit.'));
      el.appendChild(res);
      function cmpRow(label, a, b, t) { var f = function (v) { return t === 'm' ? fmt.money(v, true) : t === 'p' ? fmt.pct(v, 2) : String(v); }; return h('tr', null, h('td', null, label), h('td', { class: 'v' }, f(a)), h('td', { class: 'v' }, f(b))); }
      function stat(t, b) { return h('div', { class: 'stat' }, h('div', { class: 'stat-title' }, t), h('div', { class: 'stat-big' }, String(b))); }

      /* Day log */
      var log = st.dayLogs[year] || {};
      var counts = k.full.counts;
      var logCard = h('div', { class: 'card no-print-packet' }, h('h3', null, 'Day log, ' + year),
        h('div', { class: 'totals' },
          tot('Worked everywhere', counts.worked), tot('In-city', counts.inCity), tot('Outside city', counts.outside), tot('Leave', counts.leave), tot('Partial days', counts.partial), tot('Weekdays not logged', counts.missingWeekdays)),
        h('p', { class: 'muted small' }, 'Tap a day to cycle: blank → In-office → Remote outside → Travel outside → Travel inside → Leave. A day with any work inside the city is an in-city day; partial days are flagged in the table below and never claimed as outside days.'));
      function tot(l, v) { return h('div', { class: 'tot' }, h('span', { class: 'tot-v' }, String(v)), h('span', { class: 'tot-l' }, l)); }

      var month = st.ui.kcmoMonth != null ? st.ui.kcmoMonth : (new Date().getFullYear() === year ? new Date().getMonth() : 0);
      var nav = h('div', { class: 'row month-nav' },
        h('button', { type: 'button', disabled: month === 0 ? 'disabled' : null, on: { click: function () { api.setUi('kcmoMonth', month - 1); } } }, '‹'),
        h('select', { 'aria-label': 'Month', on: { change: function (e) { api.setUi('kcmoMonth', Number(e.target.value)); } } }, MONTHS.map(function (m, i) { return h('option', { value: String(i), selected: i === month ? 'selected' : null }, m); })),
        h('button', { type: 'button', disabled: month === 11 ? 'disabled' : null, on: { click: function () { api.setUi('kcmoMonth', month + 1); } } }, '›'));
      logCard.appendChild(nav);
      logCard.appendChild(monthGrid(api, year, month, log));
      logCard.appendChild(dayTable(api, year, month, log));
      el.appendChild(logCard);

      el.appendChild(patternCard(api, year, log));

      el.appendChild(h('div', { class: 'card no-print-packet' }, h('h3', null, 'Export and print'),
        h('div', { class: 'row' },
          h('button', { type: 'button', on: { click: function () { TA.storage.download('kcmo-day-log-' + year + '.csv', toCsv(year, log), 'text/csv'); } } }, 'Download day log (CSV)'),
          h('button', { type: 'button', on: { click: function () { document.body.classList.add('print-packet'); root.print(); setTimeout(function () { document.body.classList.remove('print-packet'); }, 500); } } }, 'Print documentation packet'))));

      el.appendChild(packet(api, year, k, log, kc));
    }
  };

  function monthGrid(api, year, month, log) {
    var h = api.h;
    var first = Date.UTC(year, month, 1);
    var days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    var lead = new Date(first).getUTCDay();
    var cells = [];
    DOW.forEach(function (d) { cells.push(h('div', { class: 'dow' }, d)); });
    for (var i = 0; i < lead; i++) cells.push(h('div', { class: 'day empty' }));
    for (var d = 1; d <= days; d++) {
      (function (d) {
        var key = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        var e = log[key];
        var wd = new Date(Date.UTC(year, month, d)).getUTCDay();
        var cat = e && e.cat;
        cells.push(h('button', { type: 'button', class: 'day ' + (cat ? 'c-' + cat : (wd === 0 || wd === 6 ? 'weekend' : 'unlogged')) + (e && e.partial ? ' partial' : ''),
          'aria-label': key + ': ' + (cat ? K.CATEGORIES[cat].label : 'not logged'),
          on: { click: function () {
            var idx = CYCLE.indexOf(cat || null);
            var next = CYCLE[(idx + 1) % CYCLE.length];
            api.setDayLog(function (L) {
              if (!next) delete L[key];
              else L[key] = Object.assign({ partial: false, location: '', evidence: '', basis: 'contemporaneous', note: '' }, L[key] || {}, { cat: next });
            });
          } } }, h('span', { class: 'dnum' }, String(d)), h('span', { class: 'dcat' }, cat ? SHORT[cat] : '')));
      })(d);
    }
    return h('div', { class: 'month-grid' }, cells);
  }

  function dayTable(api, year, month, log) {
    var h = api.h;
    var keys = Object.keys(log).filter(function (k) { return k.slice(0, 7) === year + '-' + String(month + 1).padStart(2, '0'); }).sort();
    if (!keys.length) return h('p', { class: 'muted small' }, 'No days logged in ' + MONTHS[month] + '.');
    function upd(key, prop, v, rer) { api.setDayLog(function (L) { L[key][prop] = v; }, { rerender: rer }); }
    return h('details', { class: 'detail', open: 'open' }, h('summary', null, 'Details for ' + MONTHS[month] + ' (' + keys.length + ' days)'),
      h('div', { class: 'table-scroll' }, h('table', { class: 'edit daytable' },
        h('thead', null, h('tr', null, ['Date', 'Category', 'Partial day in office', 'Work location', 'Evidence', 'Basis', 'Note'].map(function (x) { return h('th', null, x); }))),
        h('tbody', null, keys.map(function (key) {
          var e = log[key];
          return h('tr', null, h('td', null, key.slice(5) + ' ' + DOW[new Date(C.parseDate(key)).getUTCDay()]),
            h('td', null, h('select', { 'aria-label': 'Category', on: { change: function (ev) { upd(key, 'cat', ev.target.value, true); } } },
              K.CATEGORY_ORDER.map(function (c) { return h('option', { value: c, selected: c === e.cat ? 'selected' : null }, K.CATEGORIES[c].label); }))),
            h('td', { class: 'c' }, h('input', { type: 'checkbox', 'aria-label': 'Partial day', checked: !!e.partial, on: { change: function (ev) { upd(key, 'partial', ev.target.checked, true); } } })),
            h('td', null, h('input', { type: 'text', value: e.location || '', 'aria-label': 'Location', on: { change: function (ev) { upd(key, 'location', ev.target.value, false); } } })),
            h('td', null, h('select', { 'aria-label': 'Evidence', on: { change: function (ev) { upd(key, 'evidence', ev.target.value, false); } } },
              [h('option', { value: '' }, '—')].concat(EVIDENCE.map(function (x) { return h('option', { value: x, selected: x === e.evidence ? 'selected' : null }, x); })))),
            h('td', null, h('select', { 'aria-label': 'Basis', on: { change: function (ev) { upd(key, 'basis', ev.target.value, false); } } },
              BASIS.map(function (b) { return h('option', { value: b[0], selected: b[0] === e.basis ? 'selected' : null }, b[1]); }))),
            h('td', null, h('input', { type: 'text', value: e.note || '', 'aria-label': 'Note', on: { change: function (ev) { upd(key, 'note', ev.target.value, false); } } })));
        })))));
  }

  function patternCard(api, year, log) {
    var h = api.h;
    var p = { type: 'weekly', nth: [1], weekdays: [], other: 'remote', basis: 'reconstructed-outlook', evidence: 'Outlook calendar', from: year + '-01-01', to: year + '-12-31', officeLoc: '', otherLoc: '', overwrite: false };
    var wdBoxes = [1, 2, 3, 4, 5].map(function (d) {
      return h('label', { class: 'inline' }, h('input', { type: 'checkbox', on: { change: function (e) { if (e.target.checked) p.weekdays.push(d); else p.weekdays = p.weekdays.filter(function (x) { return x !== d; }); } } }), ' ' + DOW[d]);
    });
    var nthBoxes = [1, 2, 3, 4, 5].map(function (n) {
      return h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: n === 1, on: { change: function (e) { if (e.target.checked) p.nth.push(n); else p.nth = p.nth.filter(function (x) { return x !== n; }); } } }), ' ' + ['1st', '2nd', '3rd', '4th', '5th'][n - 1]);
    });
    var nthRow = h('div', { class: 'row', style: 'display:none' }, 'Which weeks of the month: ', nthBoxes);
    return h('details', { class: 'card section no-print-packet' }, h('summary', null, h('h3', null, 'Fill the year from a pattern')),
      h('p', { class: 'muted small' }, 'Generate weekdays from a recurring in-office pattern (for example, the first Tuesday and Wednesday of each month), then fix exceptions by hand: holidays, vacation, sick days, extra office days.'),
      h('div', { class: 'grid' },
        h('div', { class: 'field' }, h('label', null, 'Pattern'), h('select', { on: { change: function (e) { p.type = e.target.value; nthRow.style.display = p.type === 'monthlyNth' ? '' : 'none'; } } },
          h('option', { value: 'weekly' }, 'Every week on these days'), h('option', { value: 'monthlyNth' }, 'Certain weeks of each month'))),
        h('div', { class: 'field wide' }, h('label', null, 'In-office days'), h('div', { class: 'row' }, wdBoxes)),
        h('div', { class: 'field wide' }, nthRow),
        h('div', { class: 'field' }, h('label', null, 'Other weekdays are'), h('select', { on: { change: function (e) { p.other = e.target.value; } } },
          h('option', { value: 'remote' }, 'Remote outside city'), h('option', { value: 'office' }, 'In-office (KCMO)'))),
        h('div', { class: 'field' }, h('label', null, 'From'), h('input', { type: 'date', value: p.from, on: { change: function (e) { p.from = e.target.value; } } })),
        h('div', { class: 'field' }, h('label', null, 'To'), h('input', { type: 'date', value: p.to, on: { change: function (e) { p.to = e.target.value; } } })),
        h('div', { class: 'field' }, h('label', null, 'Office location'), h('input', { type: 'text', placeholder: 'e.g. downtown office, KCMO', on: { input: function (e) { p.officeLoc = e.target.value; } } })),
        h('div', { class: 'field' }, h('label', null, 'Remote location'), h('input', { type: 'text', placeholder: 'e.g. home, Overland Park KS', on: { input: function (e) { p.otherLoc = e.target.value; } } })),
        h('div', { class: 'field' }, h('label', null, 'Basis of reconstruction'), h('select', { on: { change: function (e) { p.basis = e.target.value; } } },
          BASIS.map(function (b) { return h('option', { value: b[0], selected: b[0] === p.basis ? 'selected' : null }, b[1]); }))),
        h('div', { class: 'field' }, h('label', null, 'Evidence'), h('select', { on: { change: function (e) { p.evidence = e.target.value; } } },
          EVIDENCE.map(function (x) { return h('option', { value: x, selected: x === p.evidence ? 'selected' : null }, x); }))),
        h('div', { class: 'field check' }, h('input', { type: 'checkbox', id: 'pat-over', on: { change: function (e) { p.overwrite = e.target.checked; } } }), h('label', { for: 'pat-over' }, 'Overwrite days already logged'))),
      h('button', { type: 'button', on: { click: function () {
        if (!p.weekdays.length && p.other !== 'office') { root.alert('Pick at least one in-office weekday.'); return; }
        var gen = K.generatePattern(year, { type: p.type, weekdays: p.weekdays, nth: p.nth }, { from: p.from, to: p.to, otherCat: p.other, officeLocation: p.officeLoc, otherLocation: p.otherLoc, evidence: p.evidence, basis: p.basis });
        var n = Object.keys(gen).length, kept = 0;
        api.setDayLog(function (L) { Object.keys(gen).forEach(function (key) { if (L[key] && !p.overwrite) { kept++; return; } L[key] = gen[key]; }); });
        root.alert('Filled ' + (n - kept) + ' weekdays' + (kept ? '; kept ' + kept + ' already logged' : '') + '. Now mark holidays and leave by tapping those days.');
      } } }, 'Generate'));
  }

  function toCsv(year, log) {
    var esc = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var rows = [['Date', 'Weekday', 'Category', 'Counts as', 'Partial day in office', 'Work location', 'Evidence', 'Basis of reconstruction', 'Note']];
    Object.keys(log).filter(function (k) { return k.slice(0, 4) === String(year); }).sort().forEach(function (k) {
      var e = log[k], c = K.CATEGORIES[e.cat];
      if (!c) return;
      var counts = !c.worked ? 'Excluded (leave)' : (c.outside && !e.partial ? 'Outside city' : 'In city');
      rows.push([k, DOW[new Date(C.parseDate(k)).getUTCDay()], c.label, counts, e.partial ? 'Yes' : '', e.location, e.evidence, basisLabel(e.basis), e.note]);
    });
    return rows.map(function (r) { return r.map(esc).join(','); }).join('\r\n') + '\r\n';
  }

  /* ---------- the five deliverables ---------- */
  function packet(api, year, k, log, kc) {
    var h = api.h, fmt = api.fmt;
    var ch = k.chosen, nr = ch.rd109nr, rd = ch.rd109;
    var name = kc.employeeName || '[Employee name]', employer = kc.employerName || '[Employer name]';
    var office = kc.officeAddress || '[Office address]';
    var basisCounts = {};
    Object.keys(log).forEach(function (key) { if (key.slice(0, 4) === String(year) && log[key].cat) { var b = log[key].basis || 'contemporaneous'; basisCounts[b] = (basisCounts[b] || 0) + 1; } });
    var evidence = {};
    Object.keys(log).forEach(function (key) { if (key.slice(0, 4) === String(year) && log[key].evidence) evidence[log[key].evidence] = true; });
    var reconstructed = (basisCounts['reconstructed-outlook'] || 0) + (basisCounts['reconstructed-memory'] || 0);
    var method = reconstructed
      ? 'Method: ' + reconstructed + ' of the ' + Object.keys(basisCounts).reduce(function (a, b) { return a + basisCounts[b]; }, 0) + ' logged days were reconstructed after the fact' +
        (basisCounts['reconstructed-outlook'] ? ' (' + basisCounts['reconstructed-outlook'] + ' from Outlook calendar entries' : ' (') + (basisCounts['reconstructed-memory'] ? (basisCounts['reconstructed-outlook'] ? '; ' : '') + basisCounts['reconstructed-memory'] + ' from memory' : '') + ')' +
        ', not recorded at the time. No badge or door-access records were available. Each entry in the attached log states its basis. Any day with work performed inside city limits, however brief, is counted as an in-city day; no partial days are claimed as days outside the city.'
      : 'Method: the day log was kept contemporaneously. Any day with work performed inside city limits, however brief, is counted as an in-city day; no partial days are claimed as days outside the city.';
    var period = k.mode === 'partial' ? k.partial.from + ' through ' + year + '-12-31' : 'calendar year ' + year;

    var p = h('div', { class: 'packet' }, h('h2', { class: 'packet-title' }, 'KCMO earnings tax refund documentation packet, ' + year));

    /* 5. Summary cover sheet first in print order */
    p.appendChild(h('section', { class: 'page' }, h('h3', null, 'Summary cover sheet'),
      h('table', { class: 'kv' }, h('tbody', null,
        r2('Employee', name), r2('Job title', kc.jobTitle || ''), r2('Employer', employer), r2('Employer address', kc.employerAddress || ''),
        r2('Office location', office + ' — inside Kansas City, Missouri city limits'), r2('Tax year / period counted', String(year) + ' / ' + period),
        r2('W-2 box 18 wages', fmt.money(rd.taxableWages, true)), r2('Days worked everywhere', String(nr.line1)), r2('Whole days worked outside the city', String(nr.line2)),
        r2('Percentage outside', fmt.pct(nr.line3, 2)), r2('Earnings tax withheld (box 19)', fmt.money(rd.withheld, true)),
        r2(k.refund >= 0 ? 'Refund claimed' : 'Balance due', fmt.money(Math.abs(k.refund), true)),
        r2('Records relied on', Object.keys(evidence).join(', ') || '[list records]'))),
      h('p', { class: 'method' }, method)));

    p.appendChild(h('section', { class: 'page' }, h('h3', null, 'RD-109NR line values (for Quick Tax)'),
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

    /* Day log grouped by month */
    var logSec = h('section', { class: 'page' }, h('h3', null, 'Day log, ' + year), h('p', { class: 'method small' }, method));
    var catTotals = {};
    for (var m = 0; m < 12; m++) {
      var prefix = year + '-' + String(m + 1).padStart(2, '0');
      var keys = Object.keys(log).filter(function (key) { return key.slice(0, 7) === prefix && log[key].cat; }).sort();
      if (!keys.length) continue;
      logSec.appendChild(h('h4', null, MONTHS[m]));
      logSec.appendChild(h('table', { class: 'lines log' }, h('thead', null, h('tr', null, ['Date', 'Category', 'Counts as', 'Partial', 'Location', 'Evidence', 'Basis', 'Note'].map(function (x) { return h('th', null, x); }))),
        h('tbody', null, keys.map(function (key) {
          var e = log[key], c = K.CATEGORIES[e.cat];
          catTotals[e.cat] = (catTotals[e.cat] || 0) + 1;
          return h('tr', null, h('td', null, key + ' ' + DOW[new Date(C.parseDate(key)).getUTCDay()]), h('td', null, c.label), h('td', null, !c.worked ? 'Excluded' : (c.outside && !e.partial ? 'Outside' : 'In city')),
            h('td', null, e.partial ? 'Yes' : ''), h('td', null, e.location || ''), h('td', null, e.evidence || ''), h('td', null, basisLabel(e.basis)), h('td', null, e.note || ''));
        }))));
    }
    logSec.appendChild(h('h4', null, 'Category totals'));
    logSec.appendChild(h('table', { class: 'kv' }, h('tbody', null, K.CATEGORY_ORDER.map(function (c) { return r2(K.CATEGORIES[c].label, String(catTotals[c] || 0)); }).concat([r2('Partial days (counted in city)', String(k.full.counts.partial))]))));
    p.appendChild(logSec);

    /* HR letter */
    p.appendChild(h('section', { class: 'page letter' }, h('h3', null, 'Employer verification letter'),
      h('p', null, '[Date]'), h('p', null, 'City of Kansas City, Missouri', h('br'), 'Revenue Division — Earnings Tax'),
      h('p', null, 'Re: Verification of work location for ', name, ', tax year ', String(year)),
      h('p', null, 'This letter confirms that ', name, (kc.jobTitle ? ', ' + kc.jobTitle + ',' : ''), ' is employed by ', employer, '. The employee\'s assigned office is located at ', office, ', inside Kansas City, Missouri city limits.'),
      h('p', null, 'During ', period, ', the employee worked ', h('strong', null, String(nr.line1 - nr.line2)), ' days at or within Kansas City, Missouri city limits and ', h('strong', null, String(nr.line2)), ' whole days outside the city limits, for a total of ', String(nr.line1), ' days worked. Days of leave are not included in these counts.'),
      h('p', null, 'To the best of my knowledge, this information is accurate based on the employer\'s records and the employee\'s work schedule.'),
      h('div', { class: 'sign' },
        h('p', null, 'Signature: ______________________________'), h('p', null, 'Name: ______________________________'),
        h('p', null, 'Title: ______________________________'), h('p', null, 'Phone or email: ______________________________'), h('p', null, 'Date: ______________________'))));
    return p;
    function r2(a, b) { return h('tr', null, h('th', null, a), h('td', null, b)); }
    function r3(a, b, c) { return h('tr', null, h('td', { class: 'form' }, a), h('td', null, b), h('td', { class: 'v' }, c)); }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
