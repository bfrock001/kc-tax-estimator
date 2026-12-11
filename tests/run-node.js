#!/usr/bin/env node
/* Runs the same test cases as tests/index.html, in node, with no dependencies:
 *   node tests/run-node.js            (add -v to list every assertion)
 * Loads the browser scripts into one sandbox in the same order index.html does. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var rootDir = path.join(__dirname, '..');
var files = [
  'tax-years/2025.js', 'tax-years/2026.js', 'tax-years/2027.js',
  'js/engine-common.js', 'js/tables.js', 'js/engine-federal.js', 'js/engine-missouri.js', 'js/engine-kansas.js',
  'js/engine-kcmo.js', 'js/engine-estimated.js', 'js/engine-planner.js',
  'js/engine-payplan.js', 'js/help.js',
  'tests/harness.js', 'tests/cases-federal.js', 'tests/cases-kansas.js', 'tests/cases-missouri.js',
  'tests/cases-kcmo.js', 'tests/cases-estimated.js', 'tests/cases-payplan.js'
];
var sandbox = { console: console };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
files.forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(rootDir, f), 'utf8'), sandbox, { filename: f });
});

var verbose = process.argv.indexOf('-v') !== -1;
var out = sandbox.TestHarness.runAll();
out.results.forEach(function (r) {
  console.log((r.pass ? 'PASS ' : 'FAIL ') + String(r.id).padEnd(5) + r.name);
  if (r.error) console.log('       error: ' + r.error);
  r.results.forEach(function (a) {
    if (!a.ok || verbose) console.log('       ' + (a.ok ? 'ok  ' : 'BAD ') + a.path + ': expected ' + a.expected + ', got ' + JSON.stringify(a.actual));
  });
});
console.log('');
out.configs.forEach(function (c) {
  console.log('Config ' + c.year + ' (' + c.status + '): ' + c.findings.length + ' validation finding(s)');
  if (verbose || c.year === 2026) c.findings.forEach(function (f) { console.log('       ' + f.path + ': ' + f.message); });
});
console.log('\n' + out.passed + ' passed, ' + out.failed + ' failed');

/* Acceptance check: no tax constants in engine code. Flags numeric literals of 3+ digits or
 * decimals other than a short allow-list of non-tax numbers (days, months, percent scale). */
var allowed = ['100', '365', '366', '400', '86400000', '1e-9', '0.5', '0.01', '0.005', '2500', '300000', '150000', '5000000'];
var engineFiles = fs.readdirSync(path.join(rootDir, 'js')).filter(function (f) { return /^engine-.*\.js$/.test(f); });
var hits = [];
engineFiles.forEach(function (f) {
  var src = fs.readFileSync(path.join(rootDir, 'js', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
  var re = /(?<![\w.])(\d+\.\d+|\d{3,}|\de-\d)(?![\w])/g, m;
  while ((m = re.exec(src))) if (allowed.indexOf(m[1]) === -1) hits.push(f + ': ' + m[1]);
});
console.log(hits.length ? 'Possible hard-coded constants:\n  ' + hits.join('\n  ') : 'No hard-coded tax constants found in engine files.');

/* Acceptance check: every input has hover help (what / where / effect), and every config token in
 * that text resolves for the shipped years. Keys are read from the UI source so a new input without
 * help fails here. */
var helpProblems = [];
var TAh = sandbox.TaxApp, helpTable = TAh.help.entries;
var wanted = {};
fs.readdirSync(path.join(rootDir, 'js')).filter(function (f) { return /^ui.*\.js$/.test(f) && f !== 'ui-tables.js'; }).forEach(function (f) {
  fs.readFileSync(path.join(rootDir, 'js', f), 'utf8').split('\n').forEach(function (ln) {
    var m, re;
    if (/field\(\{/.test(ln)) {
      var help = ln.match(/help: '([^']+)'/), k = ln.match(/(?:key|id): '([^']+)'/);
      var key = help ? help[1] : (k ? k[1] : null);
      if (key && key.slice(-1) !== '-') wanted[key] = f;
    }
    re = /kfield\('(\w+)'/g; while ((m = re.exec(ln))) wanted['kc-' + m[1]] = f;
    re = /help\.icon\('([^']+)'/g; while ((m = re.exec(ln))) wanted[m[1]] = f;
    re = /\['[^']*', '((?:h|div|est)\.\w+)'\]/g; while ((m = re.exec(ln))) wanted[m[1]] = f;
  });
});
Object.keys(wanted).forEach(function (k) { if (!helpTable[k]) helpProblems.push('missing help for "' + k + '" (' + wanted[k] + ')'); });
Object.keys(helpTable).forEach(function (k) {
  ['what', 'where', 'effect'].forEach(function (part) { if (!helpTable[k][part] || !helpTable[k][part].trim()) helpProblems.push('help "' + k + '" has no ' + part); });
  [2025, 2026].forEach(function (yr) {
    ['single', 'mfj'].forEach(function (fs2) {
      var info = TAh.help.get(k, { cfg: TAh.tables.shippedConfig(yr), input: { filingStatus: fs2 } });
      ['what', 'where', 'effect'].forEach(function (part) { if (info[part].indexOf('(not yet published)') !== -1) helpProblems.push('help "' + k + '" ' + part + ' has a token with no value in ' + yr + ' (' + fs2 + ')'); });
    });
  });
});
console.log(helpProblems.length ? 'Help problems:\n  ' + helpProblems.join('\n  ') : 'Every input has hover help (' + Object.keys(wanted).length + ' inputs checked, ' + Object.keys(helpTable).length + ' entries).');
process.exit(out.failed || hits.length || helpProblems.length ? 1 : 0);
