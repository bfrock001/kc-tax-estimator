/* Renders TestHarness results in tests/index.html. (Kept in a file because the page's
 * content security policy forbids inline scripts.) */
(function () {
  'use strict';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function draw() {
    var showAll = document.getElementById('all').checked;
    var res = TestHarness.runAll();
    var sum = document.getElementById('summary');
    sum.innerHTML = '';
    sum.appendChild(el('h2', res.failed ? 'fail' : 'pass', res.passed + ' passed, ' + res.failed + ' failed'));
    res.configs.forEach(function (c) {
      var p = el('p', c.findings.length && c.year === 2026 ? 'fail' : '', 'Config ' + c.year + ' (' + c.status + '): ' + c.findings.length + ' validation finding(s)');
      sum.appendChild(p);
    });
    var out = document.getElementById('out');
    out.innerHTML = '';
    var byId = {};
    (globalThis.TEST_CASES || []).forEach(function (c) { byId[c.id] = c; });
    res.results.forEach(function (r) {
      var d = el('div', 'case');
      d.appendChild(el('div', r.pass ? 'pass' : 'fail', (r.pass ? 'PASS ' : 'FAIL ') + r.id + '. ' + r.name));
      if (byId[r.id] && byId[r.id].note) d.appendChild(el('div', 'note', byId[r.id].note));
      if (r.error) d.appendChild(el('div', 'asserts bad', 'Error: ' + r.error));
      var ul = el('ul', 'asserts');
      r.results.forEach(function (a) {
        if (a.ok && !showAll) return;
        ul.appendChild(el('li', a.ok ? '' : 'bad', (a.ok ? 'ok ' : 'BAD ') + a.path + ': expected ' + a.expected + ', got ' + JSON.stringify(a.actual)));
      });
      if (ul.children.length) d.appendChild(ul);
      out.appendChild(d);
    });
  }
  document.getElementById('all').addEventListener('change', draw);
  draw();
})();
