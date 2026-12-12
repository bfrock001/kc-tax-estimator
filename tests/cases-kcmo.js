/* KCMO earnings tax cases 33-37 (RD-109 / RD-109NR). The day counts are typed in; the tool does
 * not log days. Fictional figures. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 33, name: 'Full year: 260 days worked, 200 outside the city', year: 2026, kind: 'kcmo',
    note: '200/260 = 76.923%; 100,000 x 76.923% = 76,923.08 adjustment; tax 1% x 23,076.92 = 230.77; refund 1,000 - 230.77 = 769.23.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000, kcmoDaysWorked: 260, kcmoDaysOutside: 200 },
    expect: { 'rd109nr.line1': 260, 'rd109nr.line2': 200, 'rd109nr.line3': 0.7692, 'rd109.nonresidentAdjustment': 76923.0769, 'rd109.taxDue': 230.7692, refund: 769.2308, creditableTax: 230.7692 },
    tol: 0.0001
  },
  {
    id: 34, name: 'Leave days stay out of both numbers: only the typed counts matter', year: 2026, kind: 'kcmo',
    note: 'The filer leaves 21 leave days out of both numbers: 180 outside of 240 worked = 75%. Adjustment 75,000; tax 1% x 25,000 = 250; refund 1,000 - 250 = 750.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000, kcmoDaysWorked: 240, kcmoDaysOutside: 180 },
    expect: { 'rd109nr.line3': 0.75, 'rd109.nonresidentAdjustment': 75000, 'rd109.taxDue': 250, refund: 750 }
  },
  {
    id: 35, name: 'No day counts entered: no refund is claimed and all the tax goes to Kansas', year: 2026, kind: 'kcmo',
    note: 'Line 1 is blank, so the outside share is 0 and nothing is refundable. Tax 1% x 100,000 = 1,000, equal to the 1,000 withheld, so refund 0 and the whole 1,000 is creditable on K-40.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000 },
    expect: { 'rd109nr.line3': 0, 'rd109.nonresidentAdjustment': 0, 'rd109.taxDue': 1000, refund: 0, creditableTax: 1000 },
    warnings: ['kcmo-no-days']
  },
  {
    id: 36, name: 'Outside days greater than days worked is flagged as an error', year: 2026, kind: 'kcmo',
    note: 'Line 2 (270) cannot exceed line 1 (260). The engine still computes (270/260 = 103.846%) but raises an error so the figure is not trusted.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 1000, kcmoDaysWorked: 260, kcmoDaysOutside: 270 },
    expect: { 'rd109nr.line2': 270 },
    warnings: ['kcmo-outside-gt-worked']
  },
  {
    id: 37, name: 'Owes rather than is owed: withholding lower than the tax on the in-city share', year: 2026, kind: 'kcmo',
    note: '132 outside of 261 worked = 50.575%. Adjustment 100,000 x 0.50575 = 50,574.71; net 49,425.29; tax 494.25; withheld 300, so balance due 194.25.',
    input: { worksInKCMO: true, localWagesKCMO: 100000, kcmoWithheld: 300, kcmoDaysWorked: 261, kcmoDaysOutside: 132 },
    expect: { 'rd109.taxDue': 494.2529, refund: -194.2529 },
    warnings: ['kcmo-balance-due']
  }
);
