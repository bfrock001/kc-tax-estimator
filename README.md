# Federal + Kansas / Missouri tax estimator

A planning tool that runs entirely in your web browser. It estimates:

- **Federal** Form 1040 (single or married filing jointly), including Social Security taxability, capital gains stacking, the senior deduction, the SALT cap, Form 8606 basis, NIIT and the capital loss carryover.
- **Kansas** K-40 (resident), including Schedule S modifications (with the first-time home buyer savings account subtraction), Kansas itemizing on its own rules, and the credit for tax paid to Missouri and to Kansas City, Missouri.
- **Missouri** MO-1040 nonresident with MO-A and MO-NRI.
- **Kansas City, Missouri earnings tax** refund (RD-109 / RD-109NR) from two typed day counts. There is no day log or documentation packet; the filer keeps his own records.
- **Roth conversion planner**: headroom to each threshold, a marginal-rate chart, and Medicare IRMAA tiers (information only).
- **Estimated taxes**: Form 2210 regular vs annualized (Schedule AI) penalty, Kansas K-210, Missouri display.
- **Hover help**: every input has a small (i) button. Hover it, tab to it, or tap it to see what the input is, where to find it, and how it affects your return.
- **Dividends** can be entered as simple totals (1099-DIV boxes 1a, 1b and 2a, plus any U.S. government obligation amount) or one row per fund. Qualified dividends can be typed in dollars or as a percent of ordinary. The by-holding table also takes each fund's REIT (box 5) and foreign tax (box 7) figures and ends with a totals row. Only the selected kind is counted, and the Payment planner's dividend log needs the by-holding kind.
- **Payment planner**: a dated dividend log, a projection of the rest of the year, and the next federal and Kansas estimated payment (the penalty-free amount and the amount that covers the projected tax), plus a note on paying Kansas before December 31.

It is an estimate for planning, not tax advice and not a substitute for filing.

## Privacy

- Nothing you type leaves your computer. There is no server, no account, no analytics, and the page makes **no network requests at all** (a Content Security Policy in `index.html` blocks them).
- Your inputs are saved in your browser's local storage on that device only. Use **Save inputs** at the top of the page to keep a copy as a file, and **Load inputs** to bring it back on this or another computer. Each file holds one tax year.
- No personal figures are in this repository. Everyone enters their own.

## How to use it

1. Download this folder (on GitHub: **Code → Download ZIP**, then unzip), or use the GitHub Pages link for this repository.
2. Open `index.html` in Chrome, Edge, Firefox or Safari. Double-clicking it works; no installation.
3. Fill in **Setup**, then **Income & deductions**, and read **Results**.

Each person uses their own copy in their own browser. Two people sharing one browser profile would share one set of saved inputs; use saved input files to switch.

## Tabs

| Tab | What it does |
| --- | --- |
| Setup | Year, filing status, birth years, where you live and work. Decides which returns run. Scenario save, load and compare. |
| Income & deductions | Every input, each labelled with the form box it comes from. Both spouses can have an HSA: one shared family limit with family coverage, separate limits with self-only plans, each with their own 55+ catch-up. |
| Results | Line-by-line federal, Missouri and Kansas returns with the worksheets behind them, and every warning. |
| Conversion planner | Appears once a Roth conversion is entered (or switch it on in Setup). |
| Estimated taxes | Appears if you tick "I pay quarterly estimated taxes". |
| Payment planner | Appears with Estimated taxes. Log dividends as they arrive; it says what to pay next. |
| KCMO earnings tax | Appears if you work inside Kansas City, Missouri city limits. |
| Tax tables | Every rate and threshold, editable, with its source and date. |

## Updating for a new year (no programming needed)

All tax numbers live in one file per year in the `tax-years` folder, for example `tax-years/2027.js`. The program code never contains a tax number. There are two ways to update a year.

### Option A: in the app (easiest)

1. Open the app, choose the year on **Setup**, go to **Tax tables**.
2. Type each new number into its box. Each group shows where the number comes from (its *source*) and the date you checked it (*as of*). Update both, and tick **Verified** once you have checked a group against the official document.
3. Press **Validate** and fix anything it lists.
4. Press **Export year config**. This downloads a file such as `2027.js`.
5. Replace `tax-years/2027.js` in this folder with the downloaded file (keep the same name). Now those are the shipped values for everyone who uses this copy.

Edits you make in the app are saved in your browser even if you skip steps 4–5; **Reset to shipped values** throws them away.

### Option B: edit the file directly

Open `tax-years/YEAR.js` in any plain-text editor (Notepad is fine). It is a list of groups like:

```
"standardDeduction": {
  "source": "IRS Rev. Proc. 2025-32 §4.14",
  "asOf": "2025-10-09",
  "verified": true,
  "single": 16100,
  "mfj": 32200
},
```

Change only the numbers and the `source` / `asOf` text. Keep commas and quote marks exactly as they are. Write `null` (no quotes) for a number that is not published yet: the app will show it as missing and will not guess.

### Where each number comes from

| Group | Official source | Usually published |
| --- | --- | --- |
| Federal brackets, capital gains brackets, standard deduction, age-65 amount, long-term care caps | IRS revenue procedure on inflation adjustments (search "Rev. Proc. inflation adjustments YEAR") | October–November of the prior year |
| Senior deduction, SALT cap, charitable floor | The statute (P.L. 119-21); SALT cap and phase-out start rise 1% a year 2026–2029 | Fixed in law |
| HSA limits | IRS revenue procedure on HSA limits | May of the prior year |
| Medical mileage rate | IRS mileage-rate notice | December of the prior year (and mid-year changes) |
| Federal estimated-tax due dates and underpayment interest rates | Form 1040-ES; IRS quarterly interest-rate news releases | Rates announced each quarter |
| Kansas brackets, deductions, exemptions, Schedule S line numbers, K-210 | Kansas Department of Revenue individual income tax booklet and Schedule K-210 | Summer–fall |
| Missouri tax chart, standard deduction, federal tax deduction | Missouri Department of Revenue "Individual Income Tax Year Changes" and MO-1040 instructions | Late in the year |
| KCMO rate | Kansas City, Missouri Revenue Division | Rarely changes |
| IRMAA tiers | CMS fact sheet "Medicare Parts A & B Premiums and Deductibles" | November of the prior year |

### Adding a brand-new year (for example 2028)

1. Copy `tax-years/2027.js` to `tax-years/2028.js`.
2. In the new file change `"2027"` to `"2028"` on the line near the top, change `"year": 2027` to `"year": 2028`, and set `"status": "scaffold"`.
3. Open `index.html` in a text editor and add one line after the 2027 line: `<script src="tax-years/2028.js"></script>`. Do the same in `tests/index.html` (with `../` in front) and add `'tax-years/2028.js'` to the list at the top of `tests/run-node.js`.
4. Update the numbers (Option A or B above), run **Validate**, then run the tests.
5. When every group is checked and the year has been compared against a real return, set `"status": "verified"`.

A year marked `scaffold` shows a warning banner on every tab until it is completed.

## Running the tests

The tests check every intermediate figure of 97 worked examples (federal, Kansas, Missouri, KCMO, estimated tax and the planner).

- **In a browser:** open `tests/index.html`. The top line should say "97 passed, 0 failed".
- **With Node.js (optional):** `node tests/run-node.js`. Add `-v` to list every check. It also confirms no tax constant was typed into the program code.

If you changed a number in the current year's tables and a test fails, that is expected only if the test was written with the old number; otherwise the failure points at the exact step that changed.

## Reconciliation before trusting a year

Hand-built test cases prove the engine is internally consistent. Only a filed return proves it matches reality. Before marking a year `verified`, enter a real filed return for that year and compare the Results tab line by line. Investigate any difference over a few dollars rather than rounding it away. The 2025 tables were reconciled this way against two filed returns (one married filing jointly, one single) and are marked verified; the only differences were the dividend QBI deduction, foreign tax credit and energy credit. The first two are now modeled and were checked against the filed Form 8995 and Form 1116 lines; the energy credit is not modeled. Groups those returns did not exercise stay marked unverified on the Tax tables tab.

## What it does not do

Alternative minimum tax; self-employment, Schedule C and QBI from a business (only the deduction on REIT dividends, 1099-DIV box 5, is modeled); rental income; K-1s; foreign income (only the foreign tax credit on 1099-DIV foreign tax is modeled); dependents and other credits; education credits; energy credits; head of household and married filing separately; kiddie tax; net operating losses; states other than Kansas and Missouri; part-year residency; St. Louis earnings tax; required-minimum-distribution calculation; Social Security claiming advice; multi-year projections; charitable carryforward tracking; Form 8283 beyond a warning; Missouri itemized deductions. The conversion planner shows the cost of an amount you choose; it does not recommend one.

## Files

```
index.html              the app
css/app.css             styles, including print and phone layouts
js/engine-*.js          the tax calculations (pure functions, no tax numbers inside)
js/tables.js            loads and validates the year tables
js/storage.js           saves to this browser; scenario and config files
js/ui*.js, js/chart.js  the screens
tax-years/YEAR.js       every tax number for that year, with sources
tests/                  test cases and runners
```
