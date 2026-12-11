/* Estimated-tax cases 38-41 and planner cases 42+. Fictional figures. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 38, name: 'Even income: regular and annualized methods agree', year: 2026, kind: 'all',
    note: 'Tax 10,040; required 90% = 9,036, so 2,259 a quarter by either method. With no payments both penalties are equal.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, pension: 120000, paysEstimates: true },
    expect: { 'fed.totalTax': 10040, 'est.fed.requiredAnnual': 9036, 'est.fed.binding': 'current-90',
      'est.fed.regularRequired.0': 2259, 'est.fed.annualizedRequired.0': 2259, 'est.fed.annualizedRequired.1': 2259,
      'est.fed.annualizedRequired.2': 2259, 'est.fed.annualizedRequired.3': 2259,
      'est.fed.regular.totalPenalty': { same: 'est.fed.annualized.totalPenalty' }, 'est.fed.annualized.totalPenalty': { gt: 0 },
      'est.fed.penaltyDifference': 0 },
    tol: 0.02
  },
  {
    id: 39, name: 'HEADLINE: large December conversion; regular method penalizes, annualized does not', year: 2026, kind: 'all',
    note: 'Pension 60,000 even + 100,000 conversion on Dec 15. Tax 17,540; required 15,786 (3,946.50 a quarter). Annualized: tax on pension alone 2,840, so 639 per installment through Q3, then 13,869 in Q4. Paying 700/700/700 then 13,700 on Jan 15 meets every annualized installment.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, pension: 60000, rothConversion: 100000, conversionDate: '2026-12-15',
      paysEstimates: true, fedEst: [{ amount: 700, date: '2026-04-15' }, { amount: 700, date: '2026-06-15' }, { amount: 700, date: '2026-09-15' }, { amount: 13700, date: '2027-01-15' }] },
    expect: { 'fed.totalTax': 17540, 'est.fed.requiredAnnual': 15786, 'est.fed.annualizedTax.0': 2840, 'est.fed.annualizedTax.3': 17540,
      'est.fed.annualizedRequired.0': 639, 'est.fed.annualizedRequired.1': 639, 'est.fed.annualizedRequired.2': 639, 'est.fed.annualizedRequired.3': 13869,
      'est.fed.annualized.totalPenalty': 0, 'est.fed.regular.totalPenalty': { gt: 50 }, 'est.fed.recommend': 'annualized' },
    tol: 0.02
  },
  {
    id: 40, name: 'Prior-year AGI above $150,000: the 110% safe harbor binds', year: 2026, kind: 'all',
    note: 'Current tax 26,340 x 90% = 23,706. Prior tax 20,000 x 110% = 22,000 is lower.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, pension: 200000, priorFedAgi: 180000, priorFedTax: 20000, paysEstimates: true },
    expect: { 'fed.totalTax': 26340, 'est.fed.current90': 23706, 'est.fed.priorHigh': true, 'est.fed.priorAmount': 22000,
      'est.fed.binding': 'prior-110', 'est.fed.requiredAnnual': 22000 }
  },
  {
    id: 41, name: 'Current-year 90% lower than prior-year 100%: the lowest option is chosen', year: 2026, kind: 'all',
    note: 'Current tax 7,640 x 90% = 6,876 < prior 15,000 x 100%.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, pension: 100000, priorFedAgi: 140000, priorFedTax: 15000, paysEstimates: true },
    expect: { 'fed.totalTax': 7640, 'est.fed.priorHigh': false, 'est.fed.priorAmount': 15000, 'est.fed.current90': 6876,
      'est.fed.binding': 'current-90', 'est.fed.requiredAnnual': 6876 }
  },
  {
    id: 42, name: 'Planner: headroom to the top of 22% (with the senior phase-out) and IRMAA proxy table', year: 2026, kind: 'planner',
    note: 'Ordinary taxable = 102,500 + 1.12c while the senior deduction phases out (each $1 converted adds $0.12 of lost deduction). 211,400 is reached at c = 97,232.14, so 97,233 whole dollars. IRMAA for 2028 premiums uses the 2027 table as a proxy: tier 1 starts above 224,000, reached at c = 74,001.',
    input: { filingStatus: 'mfj', birthYear: 1960, spouseBirthYear: 1960, pension: 150000 },
    expect: { 'fed.taxableIncome': 102500, 'headroom.byLabel.Top of the 22% bracket.conversionAt': 97233,
      'irmaa.premiumYear': 2028, 'irmaa.tableYear': 2027, 'irmaa.exact': false, 'irmaa.tier': 0, 'irmaa.annualSurcharge': 0,
      'headroom.byLabel.IRMAA tier 1 (2028 premiums, proxy 2027 table).conversionAt': 74001, 'marginal.federal': 0.2464 },
    tol: 0.5
  },
  {
    id: 43, name: 'IRMAA: tier 2 for a couple both enrolled all year (informational, never in tax)', year: 2026, kind: 'planner',
    note: 'MAGI 300,000 for 2028 premiums against the 2027 proxy table: over 282,000 and not over 354,000 is tier 2. Surcharge (418.80-209.40) + 39.70 = 249.10 a month each; 2 x 12 x 249.10 = 5,978.40.',
    input: { filingStatus: 'mfj', birthYear: 1958, spouseBirthYear: 1958, pension: 300000 },
    expect: { 'irmaa.tier': 2, 'irmaa.surchargeMonthlyPerPerson': 249.1, 'irmaa.annualSurcharge': 5978.4, 'irmaa.nextThreshold': 354000 }
  },
  {
    id: 47, name: 'Planner: headroom rows for the SALT cap phase-out', year: 2026, kind: 'planner',
    note: 'AGI 400,000 (pension). SALT 20,000 + 10,000 = 30,000; itemized 30,000 + 10,000 mortgage = 40,000 > standard 35,500. Cap 40,400 shrinks 30% of AGI over 505,000. Starts at AGI 505,000.01: c = 105,001. Cap reaches 30,000 at AGI 505,000 + 10,400 / 0.30 = 539,666.67: c = 139,667. Cap reaches its 10,000 floor at AGI 505,000 + 30,400 / 0.30 = 606,333.33: c = 206,334.',
    input: { filingStatus: 'mfj', birthYear: 1960, spouseBirthYear: 1960, pension: 400000, ksWithholding: 20000, realEstateTax: 10000, mortgageInterest: 10000 },
    expect: { 'headroom.byLabel.SALT cap starts to shrink (30% of AGI over this).conversionAt': 105001,
      'headroom.byLabel.SALT deduction starts to be limited (cap falls to your 30000 of SALT).conversionAt': 139667,
      'headroom.byLabel.SALT cap reaches its floor (no further loss).conversionAt': 206334 }
  }
);
