/* UI core: state, persistence, tab routing, the summary bar and the Setup tab.
 * Tab modules register themselves in TaxApp.tabs; each renders from state and calls the api
 * to change inputs. All engines are called from here, never from the DOM handlers directly. */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common, T = TA.tables, S = TA.storage;

  /* ---------- tiny DOM helper ---------- */
  function h(tag, attrs) {
    var e = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') throw new Error('html attribute not allowed');
      else if (k === 'on') Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = !!v;
      else if (k === 'style') e.setAttribute('style', v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(e, arguments[i]);
    return e;
  }
  function append(e, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(e, x); }); return; }
    e.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }

  var fmt = {
    money: function (x, cents) {
      if (x === null || x === undefined || !isFinite(x)) return '—';
      var neg = x < 0; var v = Math.abs(x);
      var s = cents ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('en-US');
      return (neg ? '-$' : '$') + s;
    },
    pct: function (x, d) { return x === null || x === undefined || !isFinite(x) ? '—' : (x * 100).toFixed(d === undefined ? 1 : d) + '%'; },
    num: function (x) { return x === null || x === undefined ? '—' : Number(x).toLocaleString('en-US'); }
  };

  /* ---------- state ---------- */
  var years = T.years();
  var state = { year: null, input: null, store: null, dayLogs: null, overrides: null, ui: null, result: null, error: null };

  function defaultYear() {
    var now = new Date();
    var y = now.getFullYear();
    if (now.getMonth() <= 3) y -= 1; // Jan-Apr: most people are working on last year's return
    if (years.indexOf(y) === -1) y = years.filter(function (x) { return x !== 2025; }).slice(-1)[0] || years[years.length - 1];
    return y;
  }

  function load() {
    state.store = S.loadInputs();
    state.dayLogs = S.loadDayLogs();
    state.overrides = S.loadOverrides(years);
    state.ui = Object.assign({ tab: 'setup', showPlanner: false, chartMax: null, kcmoMonth: null }, S.loadUi());
    var y = state.store.currentYear && years.indexOf(state.store.currentYear) !== -1 ? state.store.currentYear : defaultYear();
    selectYear(y, true);
  }

  var PROFILE_KEYS = ['filingStatus', 'birthYear', 'birthMonth', 'spouseBirthYear', 'spouseBirthMonth', 'residence', 'workState', 'worksInKCMO', 'paysEstimates', 'profileName', 'kcmo'];

  function selectYear(y, initial) {
    state.year = y;
    state.store.currentYear = y;
    var inp = state.store.years[y];
    if (!inp) {
      inp = C.defaultInput(y);
      delete inp.dayLog;
      /* carry the profile forward from the most recent other year */
      var other = Object.keys(state.store.years).map(Number).sort().reverse()[0];
      if (other) PROFILE_KEYS.forEach(function (k) { if (state.store.years[other][k] !== undefined) inp[k] = JSON.parse(JSON.stringify(state.store.years[other][k])); });
      inp.year = y;
      state.store.years[y] = inp;
    }
    state.input = inp;
    if (!state.dayLogs[y]) state.dayLogs[y] = {};
    if (!initial) persist();
    recompute();
  }

  function cfg() { return T.getConfig(state.year, state.overrides); }

  function fullInput() {
    var i = JSON.parse(JSON.stringify(state.input));
    i.dayLog = state.dayLogs[state.year] || {};
    i.year = state.year;
    return i;
  }

  function recompute() {
    state.error = null;
    try { state.result = TA.planner.computeAll(fullInput(), cfg(), { exact: false }); }
    catch (e) { state.result = null; state.error = e; if (root.console) console.error(e); }
  }

  var saveTimer = null;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      S.saveInputs(state.store); S.saveDayLogs(state.dayLogs); S.saveUi(state.ui);
    }, 250);
  }

  /* ---------- api used by tab modules ---------- */
  var api = {
    h: h, fmt: fmt, state: state, cfg: cfg, fullInput: fullInput,
    set: function (key, value, opts) {
      state.input[key] = value;
      persist(); recompute();
      if (opts && opts.rerender) render(); else refreshSummary();
    },
    setDeep: function (mutator, opts) {
      mutator(state.input);
      persist(); recompute();
      if (opts && opts.rerender) render(); else refreshSummary();
    },
    setDayLog: function (mutator, opts) {
      mutator(state.dayLogs[state.year]);
      persist(); recompute();
      if (opts && opts.rerender === false) refreshSummary(); else render();
    },
    setUi: function (k, v, rerender) { state.ui[k] = v; persist(); if (rerender !== false) render(); },
    setOverride: function (newCfg) {
      if (newCfg) { state.overrides[state.year] = newCfg; S.saveOverride(state.year, newCfg); }
      else { delete state.overrides[state.year]; S.clearOverride(state.year); }
      recompute();
    },
    recompute: recompute, render: render, refreshSummary: refreshSummary, selectYear: function (y) { selectYear(y); render(); },
    years: years,
    field: field
  };

  if (TA.help) TA.help.context = function () { return { cfg: cfg(), input: fullInput() }; };

  /* ---------- generic field ---------- */
  /* def: { key, label, source, note, type: money|int|text|date|select|check|pct, options:[[v,label]], rerender, get, set } */
  function field(def) {
    var val = def.get ? def.get() : state.input[def.key];
    var id = 'f-' + (def.id || def.key);
    var onVal = function (v) {
      if (def.set) def.set(v); else api.set(def.key, v, { rerender: def.rerender });
    };
    /* typing must never re-render (that would steal focus); re-render on blur/change instead */
    var onType = function (v) {
      if (def.set) def.set(v); else api.set(def.key, v);
    };
    var control;
    if (def.type === 'select') {
      control = h('select', { id: id, on: { change: function (e) { onVal(def.parse ? def.parse(e.target.value) : e.target.value); } } },
        def.options.map(function (o) { return h('option', { value: String(o[0]), selected: String(o[0]) === String(val) ? 'selected' : null }, o[1]); }));
    } else if (def.type === 'check') {
      control = h('input', { id: id, type: 'checkbox', checked: !!val, on: { change: function (e) { onVal(e.target.checked); } } });
    } else if (def.type === 'date') {
      control = h('input', { id: id, type: 'date', value: val || '', on: { change: function (e) { onVal(e.target.value); } } });
    } else if (def.type === 'text') {
      control = h('input', { id: id, type: 'text', value: val || '', on: { input: function (e) { onType(e.target.value); }, change: def.rerender ? function () { render(); } : null } });
    } else {
      var shown = val === null || val === undefined || val === 0 ? '' : String(val);
      control = h('input', { id: id, type: 'text', inputmode: def.type === 'int' ? 'numeric' : 'decimal', autocomplete: 'off',
        class: 'num' + (def.type === 'money' ? ' money' : ''), value: shown, placeholder: def.placeholder || (def.type === 'money' ? '0' : ''),
        on: { input: function (e) { onType(e.target.value); }, change: def.rerender ? function () { render(); } : null } });
    }
    var info = TA.help ? TA.help.icon(def.help || def.key || def.id, def.label) : null;
    return h('div', { class: 'field' + (def.type === 'check' ? ' check' : '') + (def.wide ? ' wide' : '') },
      def.type === 'check' ? [control, h('label', { for: id }, def.label), info] : [h('span', { class: 'lbl' }, h('label', { for: id }, def.label), info), control],
      (def.source || def.note) ? h('div', { class: 'help' }, def.source ? h('span', { class: 'src' }, def.source) : null, def.source && def.note ? ' · ' : '', def.note || '') : null);
  }

  /* ---------- tabs ---------- */
  TA.tabs = TA.tabs || {};
  var ORDER = ['setup', 'income', 'results', 'planner', 'estimated', 'payplan', 'kcmo', 'tables'];

  function visibleTabs() {
    var inp = state.input;
    return ORDER.filter(function (id) {
      var t = TA.tabs[id];
      if (!t) return false;
      if (id === 'planner') return C.num(inp.rothConversion) > 0 || state.ui.showPlanner;
      if (id === 'estimated' || id === 'payplan') return !!inp.paysEstimates;
      if (id === 'kcmo') return !!inp.worksInKCMO;
      return true;
    });
  }

  function render() {
    var vis = visibleTabs();
    if (vis.indexOf(state.ui.tab) === -1) state.ui.tab = 'setup';
    var nav = document.getElementById('tabs');
    nav.innerHTML = '';
    vis.forEach(function (id) {
      nav.appendChild(h('button', { type: 'button', role: 'tab', class: 'tab' + (id === state.ui.tab ? ' active' : ''), 'aria-selected': id === state.ui.tab ? 'true' : 'false',
        on: { click: function () { state.ui.tab = id; persist(); render(); root.scrollTo(0, 0); } } }, TA.tabs[id].title));
    });
    renderBanner();
    refreshSummary();
    var main = document.getElementById('main');
    var scroll = root.scrollY;
    main.innerHTML = '';
    var sec = h('section', { class: 'tab-panel', id: 'panel-' + state.ui.tab });
    main.appendChild(sec);
    try { TA.tabs[state.ui.tab].render(sec, api); }
    catch (e) {
      if (root.console) console.error(e);
      sec.appendChild(h('div', { class: 'alert error' }, 'This tab failed to render: ' + (e && e.message)));
    }
    root.scrollTo(0, scroll);
    document.title = 'Tax estimator ' + state.year;
  }

  function renderBanner() {
    var b = document.getElementById('banner');
    b.innerHTML = '';
    var c = cfg();
    if (!c) return;
    if (c.status === 'scaffold') b.appendChild(h('div', { class: 'alert warn' }, h('strong', null, c.year + ' is a scaffold. '), 'Some constants are missing or unverified (shown as missing on the Tax tables tab). Do not trust these numbers until the year is completed and verified.'));
    else if (c.status === 'validation-only') b.appendChild(h('div', { class: 'alert info' }, h('strong', null, c.year + ' is for validation only. '), 'It exists to reconcile the engine against a filed return. Some 2025 constants were entered from memory and are marked unverified.'));
    else if (c.status === 'unreconciled') b.appendChild(h('div', { class: 'alert info small' }, c.year + ' constants come from primary sources, but the engine has not yet been reconciled line by line against a filed return.'));
    if (state.overrides[state.year]) b.appendChild(h('div', { class: 'alert info small' }, 'You have edited this year\'s tax tables. ', h('a', { href: '#', on: { click: function (e) { e.preventDefault(); state.ui.tab = 'tables'; render(); } } }, 'Review on the Tax tables tab.')));
    if (!S.available) b.appendChild(h('div', { class: 'alert warn small' }, 'This browser is not allowing local storage, so nothing will be remembered after you close the page. Use Save scenario to keep your inputs.'));
  }

  function refreshSummary() {
    var bar = document.getElementById('summary');
    bar.innerHTML = '';
    var r = state.result;
    if (state.error) { bar.appendChild(h('span', { class: 'err' }, 'Calculation error: ' + state.error.message)); return; }
    if (!r) return;
    if (r.missing && r.missing.length && !r.fed) { bar.appendChild(h('span', { class: 'err' }, 'Missing tax constants for ' + state.year + ' — see Tax tables.')); return; }
    var t = r.totals;
    function item(label, value, cls) { return h('div', { class: 'sum-item ' + (cls || '') }, h('span', { class: 'sum-label' }, label), h('span', { class: 'sum-value' }, value)); }
    var items = [item(String(state.year), state.input.filingStatus === 'mfj' ? 'Married jointly' : 'Single', 'muted')];
    items.push(item('Federal tax', fmt.money(t.federal)));
    if (r.ks) items.push(item('Kansas tax', fmt.money(t.kansas)));
    if (r.mo) items.push(item('Missouri tax', fmt.money(t.missouri)));
    if (r.kcmo) items.push(item('KCMO ' + (r.kcmo.refund >= 0 ? 'refund' : 'owed'), fmt.money(Math.abs(r.kcmo.refund), true)));
    items.push(item('Total tax', fmt.money(t.total), 'strong'));
    if (r.fed) items.push(item(r.fed.balance >= 0 ? 'Federal owed' : 'Federal refund', fmt.money(Math.abs(r.fed.balance)), r.fed.balance > 0 ? 'owe' : ''));
    if (r.ks) items.push(item(r.ks.balance >= 0 ? 'Kansas owed' : 'Kansas refund', fmt.money(Math.abs(r.ks.balance)), r.ks.balance > 0 ? 'owe' : ''));
    var errs = (r.warnings || []).filter(function (w) { return w.level === 'error'; }).length;
    var warns = (r.warnings || []).filter(function (w) { return w.level === 'warn'; }).length;
    if (errs || warns || (r.missing && r.missing.length)) {
      items.push(h('button', { type: 'button', class: 'sum-item link ' + (errs ? 'owe' : ''), on: { click: function () { state.ui.tab = 'results'; render(); setTimeout(function () { var w = document.getElementById('warnings'); if (w) w.scrollIntoView(); }, 0); } } },
        h('span', { class: 'sum-label' }, 'Check'), h('span', { class: 'sum-value' }, (errs ? errs + ' problem' + (errs > 1 ? 's' : '') : '') + (errs && warns ? ', ' : '') + (warns ? warns + ' warning' + (warns > 1 ? 's' : '') : '') + (r.missing.length ? ' · ' + r.missing.length + ' missing constant(s)' : ''))));
    }
    items.forEach(function (i) { bar.appendChild(i); });
  }

  /* ---------- Setup tab ---------- */
  TA.tabs.setup = {
    title: 'Setup',
    render: function (el, api) {
      var inp = state.input;
      var months = [[0, '—']].concat(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(function (m, i) { return [i + 1, m]; }));
      var thisYear = state.year;
      var ageNote = function (by) { var a = C.ageAtYearEnd(thisYear, C.num(by)); return a ? 'Age ' + a + ' at the end of ' + thisYear + '.' : 'Birth year sets the age-65 add-on, the senior deduction, HSA catch-up and Medicare months for IRMAA.'; };
      el.appendChild(h('h2', null, 'Setup'));
      el.appendChild(h('p', { class: 'lead' }, 'These answers decide which returns are computed and which tabs appear. Everything you enter stays in this browser on this device.'));
      var grid = h('div', { class: 'grid' },
        field({ key: 'year', label: 'Tax year', type: 'select', options: years.map(function (y) { var c = T.shippedConfig(y); return [y, y + (c.status === 'scaffold' ? ' (scaffold)' : c.status === 'validation-only' ? ' (validation)' : '')]; }),
          get: function () { return state.year; }, set: function (v) { api.selectYear(Number(v)); } }),
        field({ key: 'profileName', label: 'Profile name (optional)', type: 'text', note: 'Shown on printouts and saved scenarios.' }),
        field({ key: 'filingStatus', label: 'Filing status', type: 'select', options: [['single', 'Single'], ['mfj', 'Married filing jointly']], rerender: true }),
        field({ key: 'birthYear', label: 'Your birth year', type: 'int', rerender: true, note: ageNote(inp.birthYear) }),
        field({ key: 'birthMonth', label: 'Your birth month', type: 'select', options: months, parse: Number, note: 'Used only for the Medicare start month (IRMAA).' }),
        inp.filingStatus === 'mfj' ? field({ key: 'spouseBirthYear', label: 'Spouse birth year', type: 'int', rerender: true, note: ageNote(inp.spouseBirthYear) }) : null,
        inp.filingStatus === 'mfj' ? field({ key: 'spouseBirthMonth', label: 'Spouse birth month', type: 'select', options: months, parse: Number }) : null,
        field({ key: 'residence', label: 'State of residence', type: 'select', options: [['KS', 'Kansas'], ['MO', 'Missouri'], ['other', 'Other']], rerender: true }),
        field({ key: 'workState', label: 'State where you work', type: 'select', options: [['none', 'Not working'], ['KS', 'Kansas'], ['MO', 'Missouri'], ['other', 'Other']], rerender: true }),
        field({ key: 'worksInKCMO', label: 'I work inside Kansas City, Missouri city limits (at least some days)', type: 'check', rerender: true }),
        field({ key: 'paysEstimates', label: 'I pay (or should pay) quarterly estimated taxes', type: 'check', rerender: true }),
        field({ id: 'showPlanner', label: 'Show the Conversion planner tab even with no conversion entered', type: 'check', get: function () { return state.ui.showPlanner; }, set: function (v) { api.setUi('showPlanner', v); } })
      );
      el.appendChild(grid);
      var route = TA.planner.routing(inp);
      if (route.unsupported) el.appendChild(h('div', { class: 'alert warn' }, 'Only a Kansas resident (working in Kansas, in Missouri, or not working) is supported for state returns. The federal return still runs; no state numbers are shown rather than wrong ones.'));
      var list = ['Federal Form 1040'];
      if (route.missouri) list.push('Missouri MO-1040 nonresident with MO-NRI (computed first)');
      if (route.kcmo) list.push('Kansas City, Missouri earnings tax RD-109 / RD-109NR');
      if (route.kansas) list.push('Kansas K-40 resident' + (route.missouri ? ' with the credit for tax paid to Missouri' + (route.kcmo ? ' and KCMO' : '') : ''));
      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Returns computed'), h('ol', null, list.map(function (x) { return h('li', null, x); }))));

      /* scenarios */
      var sc = h('div', { class: 'card' }, h('h3', null, 'Scenarios'),
        h('p', { class: 'muted' }, 'A scenario is a file on your computer holding every input for this year (including the day log). Save one per idea, e.g. 2026-conversion-80k.json, then compare two side by side.'));
      var nameIn = h('input', { type: 'text', value: (thisYear + '-scenario'), 'aria-label': 'Scenario file name' });
      sc.appendChild(h('div', { class: 'row' }, nameIn,
        h('button', { type: 'button', on: { click: function () {
          var name = (nameIn.value || 'scenario').replace(/[^\w.\- ]+/g, '').trim() || 'scenario';
          S.download(name.replace(/\.json$/i, '') + '.json', S.scenarioJson(name, state.year, fullInput()));
        } } }, 'Save scenario'),
        fileButton('Load scenario', function (text) {
          var o = S.parseScenario(text);
          if (years.indexOf(o.year) === -1) throw new Error('This scenario is for ' + o.year + ', which this copy of the tool has no tables for.');
          if (!root.confirm('Replace your current ' + o.year + ' inputs (and day log) with "' + (o.name || 'scenario') + '"?')) return;
          var inp2 = C.normalizeInput(o.input);
          state.dayLogs[o.year] = inp2.dayLog || {};
          delete inp2.dayLog;
          var raw = JSON.parse(JSON.stringify(o.input)); delete raw.dayLog;
          state.store.years[o.year] = raw;
          api.selectYear(o.year);
        })));
      var cmp = h('div', { class: 'compare' });
      sc.appendChild(h('h4', null, 'Compare two scenario files'));
      var picked = [null, null];
      var cmpRow = h('div', { class: 'row' },
        fileButton('Pick scenario A', function (t) { picked[0] = S.parseScenario(t); showCompare(cmp, picked); }),
        fileButton('Pick scenario B', function (t) { picked[1] = S.parseScenario(t); showCompare(cmp, picked); }),
        h('button', { type: 'button', on: { click: function () { picked[0] = { name: 'Current inputs', year: state.year, input: fullInput() }; showCompare(cmp, picked); } } }, 'Use current inputs as A'));
      sc.appendChild(cmpRow); sc.appendChild(cmp);
      el.appendChild(sc);

      el.appendChild(h('div', { class: 'card' }, h('h3', null, 'Data on this device'),
        h('p', { class: 'muted' }, 'Inputs autosave in this browser only. Nothing is sent anywhere. Clearing removes inputs, day logs and edited tables for every year from this browser.'),
        h('button', { type: 'button', class: 'danger', on: { click: function () {
          if (!root.confirm('Delete all saved inputs, day logs and edited tax tables from this browser? This cannot be undone. (Saved scenario files are not affected.)')) return;
          S.clearAll(); load(); render();
        } } }, 'Clear all saved data')));
    }
  };

  function fileButton(label, onText) {
    var input = h('input', { type: 'file', accept: '.json,.js,application/json', class: 'hidden-file', on: { change: function (e) {
      var f = e.target.files[0]; if (!f) return;
      S.readFile(f).then(function (t) {
        try { onText(t); } catch (err) { root.alert(err.message); }
      }).catch(function (err) { root.alert('Could not read the file: ' + err.message); });
      e.target.value = '';
    } } });
    return h('label', { class: 'button' }, label, input);
  }
  api.fileButton = fileButton;

  function scenarioSummary(sc) {
    var c = T.getConfig(sc.year, state.overrides);
    var r = TA.planner.computeAll(sc.input, c, { exact: false, skipEstimated: true });
    if (!r.fed) return { name: sc.name, year: sc.year, error: 'Missing constants' };
    var inp = C.normalizeInput(sc.input);
    var m = TA.planner.marginal(sc.input, c, false);
    var irm = TA.planner.irmaa(r.fed.magiIrmaa, inp.filingStatus, sc.year, C.people(inp, sc.year), state.overrides);
    return { name: sc.name || '(unnamed)', year: sc.year, conversion: inp.rothConversion, agi: r.fed.agi, federal: r.totals.federal, kansas: r.totals.kansas,
      missouri: r.totals.missouri, total: r.totals.total, effective: r.totals.effectiveOnAgi, marginal: m ? m.total : null,
      irmaaTier: irm ? irm.tier : null, irmaaAnnual: irm ? irm.annualSurcharge : null };
  }

  function showCompare(box, picked) {
    box.innerHTML = '';
    var cols = picked.map(function (p) { return p ? scenarioSummary(p) : null; });
    var rows = [['Scenario', 'name', 's'], ['Tax year', 'year', 's'], ['Roth conversion', 'conversion', 'm'], ['Federal AGI', 'agi', 'm'], ['Federal tax', 'federal', 'm'],
      ['Kansas tax', 'kansas', 'm'], ['Missouri tax', 'missouri', 'm'], ['Total tax', 'total', 'm'], ['Effective rate (on AGI)', 'effective', 'p'],
      ['Marginal rate, next $100 converted', 'marginal', 'p'], ['IRMAA tier (premiums two years out)', 'irmaaTier', 's'], ['IRMAA annual surcharge', 'irmaaAnnual', 'm']];
    var f = function (v, t) { return v === null || v === undefined ? '—' : t === 'm' ? fmt.money(v) : t === 'p' ? fmt.pct(v) : String(v); };
    var tbl = h('table', { class: 'lines' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'A'), h('th', null, 'B'), h('th', null, 'B − A'))),
      h('tbody', null, rows.map(function (r) {
        var a = cols[0] && cols[0][r[1]], b = cols[1] && cols[1][r[1]];
        var d = (r[2] !== 's' && typeof a === 'number' && typeof b === 'number') ? b - a : (r[1] === 'irmaaTier' && typeof a === 'number' && typeof b === 'number' ? b - a : null);
        return h('tr', null, h('td', null, r[0]), h('td', { class: 'v' }, f(a, r[2])), h('td', { class: 'v' }, f(b, r[2])), h('td', { class: 'v' }, d === null ? '' : (r[2] === 'p' ? (d >= 0 ? '+' : '') + (d * 100).toFixed(1) + ' pts' : r[2] === 'm' ? (d >= 0 ? '+' : '') + fmt.money(d) : (d >= 0 ? '+' : '') + d)));
      })));
    box.appendChild(tbl);
  }

  /* ---------- boot ---------- */
  function boot() {
    load();
    document.getElementById('print-tab').addEventListener('click', function () { root.print(); });
    render();
    root.addEventListener('resize', debounce(function () { if (state.ui.tab === 'planner') render(); }, 300));
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  TA.ui = { api: api, boot: boot, h: h, fmt: fmt };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
