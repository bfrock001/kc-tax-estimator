/* KCMO earnings tax cases 33-37 (RD-109 / RD-109NR). 2026 has 261 weekdays: 129 from
 * Jan 1 to Jun 30 and 132 from Jul 1 to Dec 31. Fictional figures. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 33, name: 'Full year: 260 days worked, 200 outside the city', year: 2026, kind: 'kcmo',
    note: '200/260 = 76.923%; 100,000 x 76.923% = 76,923.08 adjustment; tax 1% x 23,076.92 = 230.77; refund 1,000 - 230.77 = 769.23.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000,
      dayLogPattern: [{ cat: 'remote', count: 200 }, { cat: 'office', count: 60 }, { cat: 'leave', count: 1 }] },
    expect: { 'full.counts.missingWeekdays': 0, 'chosen.rd109nr.line1': 260, 'chosen.rd109nr.line2': 200,
      'chosen.rd109.nonresidentAdjustment': 76923.0769, 'chosen.rd109.taxDue': 230.7692, refund: 769.2308, creditableTax: 230.7692 }
  },
  {
    id: 34, name: 'Leave days excluded from numerator and denominator', year: 2026, kind: 'kcmo',
    note: '21 leave days drop out: 180 / 240 = 75%. Adjustment 75,000; tax 250; refund 750.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000,
      dayLogPattern: [{ cat: 'remote', count: 180 }, { cat: 'office', count: 60 }, { cat: 'leave', count: 21 }] },
    expect: { 'full.counts.leave': 21, 'chosen.rd109nr.line1': 240, 'chosen.rd109nr.line2': 180, 'chosen.rd109nr.line3': 0.75, refund: 750 }
  },
  {
    id: 35, name: 'Partial day in the office counted as an in-city day', year: 2026, kind: 'kcmo',
    note: 'One remote day with a stop at the office is a partial day: it counts as in-city, so 199 outside, not 200.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000,
      dayLogPattern: [{ cat: 'remote', count: 199 }, { cat: 'remote', count: 1, partial: true }, { cat: 'office', count: 60 }, { cat: 'leave', count: 1 }] },
    expect: { 'full.counts.partial': 1, 'full.counts.inCity': 61, 'chosen.rd109nr.line1': 260, 'chosen.rd109nr.line2': 199 },
    warnings: ['kcmo-partial']
  },
  {
    id: 36, name: 'Partial-year box 18 versus full-year, same facts', year: 2026, kind: 'kcmo',
    note: 'Withholding began Jul 1; box 18 = 50,000 of H2 wages. Full-year counts: 229/261 outside, refund 438.70. Partial-year counts (Jul-Dec): 100/132, refund 378.79. Partial is right for H2-only box 18; difference -59.91.',
    input: { worksInKCMO: true, localWagesKCMO: 50000, kcmoWithheld: 500, kcmo: { box18Mode: 'partial', partialStart: '2026-07-01' },
      dayLogPattern: [{ cat: 'remote', from: '2026-01-01', to: '2026-06-30' }, { cat: 'office', from: '2026-07-01', to: '2026-08-13' },
        { cat: 'remote', from: '2026-08-14', to: '2026-12-31' }] },
    expect: { mode: 'partial', 'full.rd109nr.line1': 261, 'full.rd109nr.line2': 229, 'partial.rd109nr.line1': 132, 'partial.rd109nr.line2': 100,
      'full.rd109.refund': 438.6973, 'partial.rd109.refund': 378.7879, modeDifference: -59.9094, refund: 378.7879 }
  },
  {
    id: 37, name: 'Owes rather than is owed: in-city work before withholding began', year: 2026, kind: 'kcmo',
    note: 'In the office all of H1, remote all of H2, but withholding (300) only from Jul 1. 132/261 outside; tax 1% x 49,425.29 = 494.25; balance due 194.25.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 300, kcmo: { box18Mode: 'full', partialStart: '2026-07-01' },
      dayLogPattern: [{ cat: 'office', from: '2026-01-01', to: '2026-06-30' }, { cat: 'remote', from: '2026-07-01', to: '2026-12-31' }] },
    expect: { mode: 'full', 'chosen.rd109nr.line1': 261, 'chosen.rd109nr.line2': 132, 'chosen.rd109.taxDue': 494.2529, refund: -194.2529 },
    warnings: ['kcmo-owe', 'kcmo-balance-due']
  }
);
