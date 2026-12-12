# CLAUDE.md

Static, browser-only federal + Kansas + Missouri + KCMO tax estimator. See README.md for the user-facing description and the year-update procedure.

## Hard rules

- **No network, no build step, no dependencies.** Vanilla HTML/CSS/JS that works from `file://`. Classic `<script>` tags on the `TaxApp` global namespace (ES modules and `fetch` of JSON fail under `file://`). The CSP meta tag in `index.html` must keep `connect-src 'none'`; never add CDN scripts, fonts or analytics.
- **No tax constants in code.** Every rate, threshold, cap, date and percentage lives in `tax-years/YEAR.js` (JSON wrapped in one assignment line). `node tests/run-node.js` greps the engine files for numeric literals; keep it clean. UI help text should read constants from the config too.
- **Missing means null, never guessed.** Unpublished values are `null`; `TaxApp.common.need()` throws `MissingConstantError`, which `computeAll` reports per engine. Engines only `need()` what the inputs actually use.
- **No personal figures anywhere in the repo.** Test cases use fictional people. The requirements spec (`*project request.md`) holds family details and is git-ignored; do not commit it.
- **Out-of-scope items get no input fields** (AMT, SE, rental, K-1, dependents, HOH/MFS, other states, part-year, RMD calc, a KCMO day log or any per-day tracking, etc. — list in README). The KCMO tab takes two typed day counts; the filer keeps his own records.

## Architecture

- Engines are pure: `computeFederal(input, cfg, {exact})`, `computeMissouri(input, fed, cfg)`, `computeKcmo(input, cfg)`, `computeKansas(input, fed, cfg, {moTax, moSourceIncome, kcmoCreditable})`, `computeEstimated(input, cfg, results)`. Each returns named intermediates plus `warnings: [{level, code, message}]`.
- Order: federal → Missouri → KCMO → Kansas (Kansas credit includes MO tax and unrefunded KCMO tax). `engine-planner.js` `computeAll` orchestrates; it also has headroom (bisection on conversion amount), chart, marginal, IRMAA.
- `engine-payplan.js` `compute(input, cfg, asOfIso)` projects the dividend log (`divLog`, `divProj`) into a full-year input, reruns `computeAll`, and returns the next federal and Kansas payment from the estimated-tax rows. `ui-payplan.js` is its tab (shown with `paysEstimates`). Test cases use `kind: 'payplan'` with `asOf`.
- `exact: false` (Results) uses the published tax-table midpoint lookup below $100k; the planner and estimated-tax annualization use exact rates.
- Inputs are normalized by `common.normalizeInput` (numbers may arrive as strings with `$`/commas). Ages come from birth year (age at Dec 31). Medicare months for IRMAA come from birth month.
- Storage keys: `kcfe:v1:inputs` (`{currentYear, years:{Y: input}}`), `kcfe:v1:tableOverrides:Y` (full edited config), `kcfe:v1:ui`.
- Hover help: `js/help.js` holds one entry per input (`what`, `where`, `effect`), shown by the (i) button that `api.field` adds beside each label (table headers call `TA.help.icon(key)`). Text takes config tokens (`{$path}` money, `{%path}` percent, `{#path}` number; `.*` = filing status), so no tax number is typed there. `node tests/run-node.js` fails if any input key in `js/ui*.js` has no entry or a token has no value in 2025/2026. A new input needs its help entry.
- UI: `js/ui.js` is the core (state, api, Setup tab) and must load last; tab modules register in `TaxApp.tabs`. Typing never re-renders (focus); `rerender` fields redraw on change.

## Testing

- `node tests/run-node.js` (or open `tests/index.html`). Cases are plain objects in `tests/cases-*.js`: `{id, name, year, kind: federal|all|kcmo|planner, exact, patch, input, expect: {'result.path': value | {gt}|{lt}|{same}|{approx,tol}}, warnings: [codes]}`. Every case asserts intermediates, and its `note` shows the hand arithmetic. Add a case for every engine change.
- Status values: `scaffold` (incomplete; banner), `unreconciled` (sourced, not yet matched to a filed return), `verified`, `validation-only` (a year kept only to reconcile; none now). Don't mark a year `verified` until it reconciles line by line against a filed return.

## Preview

Serve the folder over localhost for the in-app browser (it renders `file://` as a static snapshot); also check real `file://` in Chrome/Edge before release, since the CSP must allow `file:` script sources.
