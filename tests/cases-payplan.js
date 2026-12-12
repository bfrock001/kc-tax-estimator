/* Payment planner cases 49-55: dividend projection from the log, and the next federal and
 * Kansas estimated payment. Every figure is fictional; the arithmetic is in each note. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 49, name: 'Payment planner: pace projection scales dividends received so far to a full year', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Jan 1 to Mar 14 is 31 + 28 + 14 = 73 days of 365, so the pace factor is 365 / 73 = 5. Received 1,000 ordinary / 800 qualified projects to 5,000 / 4,000.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000,
      divLog: [{ date: '2026-03-10', name: 'Fund A', ordinary: 1000, qualified: 800 }], divProj: { mode: 'pace' } },
    expect: { 'dividends.elapsedDays': 73, 'dividends.receivedOrdinary': 1000, 'dividends.annualOrdinary': 5000, 'dividends.annualQualified': 4000 }
  },
  {
    id: 50, name: 'Payment planner: a dividend already scheduled later in the year is not counted twice', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Same log plus 500 / 400 dated Dec 15. The pace figure (5,000 / 4,000) is above everything logged (1,500 / 1,200), so the projection stays 5,000 / 4,000 rather than adding the scheduled amount again.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000,
      divLog: [{ date: '2026-03-10', name: 'Fund A', ordinary: 1000, qualified: 800 }, { date: '2026-12-15', name: 'Fund A', ordinary: 500, qualified: 400 }], divProj: { mode: 'pace' } },
    expect: { 'dividends.receivedOrdinary': 1000, 'dividends.scheduledOrdinary': 500, 'dividends.annualOrdinary': 5000, 'dividends.annualQualified': 4000 }
  },
  {
    id: 51, name: 'Payment planner: "nothing more expected" counts only what is logged', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Logged 1,000 + 500 ordinary and 800 + 400 qualified: 1,500 / 1,200.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000,
      divLog: [{ date: '2026-03-10', name: 'Fund A', ordinary: 1000, qualified: 800 }, { date: '2026-12-15', name: 'Fund A', ordinary: 500, qualified: 400 }], divProj: { mode: 'none' } },
    expect: { 'dividends.annualOrdinary': 1500, 'dividends.annualQualified': 1200 }
  },
  {
    id: 52, name: 'Payment planner: manual remaining dividends are added to the log', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Logged 1,500 / 1,200 plus expected remaining 2,000 ordinary and 1,500 qualified: 3,500 / 2,700.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000,
      divLog: [{ date: '2026-03-10', name: 'Fund A', ordinary: 1000, qualified: 800 }, { date: '2026-12-15', name: 'Fund A', ordinary: 500, qualified: 400 }],
      divProj: { mode: 'manual', remOrdinary: 2000, remQualified: 1500 } },
    expect: { 'dividends.annualOrdinary': 3500, 'dividends.annualQualified': 2700 }
  },
  {
    id: 53, name: 'Payment planner: dividends are placed in the estimated-tax periods they arrive in', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'The logged 1,000 falls in Jan-Mar. The projected extra 4,000 is spread over the months still ahead in proportion: Apr-May 2, Jun-Aug 3, Sep-Dec 4 (total 9). Periods: 1,000; 4,000 x 2/9 = 888.89; 4,000 x 3/9 = 1,333.33; 4,000 x 4/9 = 1,777.78.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000,
      divLog: [{ date: '2026-03-10', name: 'Fund A', ordinary: 1000, qualified: 800 }], divProj: { mode: 'pace' } },
    expect: { 'dividends.periodAmounts.0': 1000, 'dividends.periodAmounts.1': 888.8889, 'dividends.periodAmounts.2': 1333.3333, 'dividends.periodAmounts.3': 1777.7778 }
  },
  {
    id: 54, name: 'Payment planner: next federal and Kansas payment after a first-quarter estimate', year: 2026, kind: 'payplan', asOf: '2026-08-01',
    note: 'Single, wages 60,000 + Treasury interest 2,000, standard deduction 16,100: taxable 45,900; federal tax 1,240 + 33,500 x 12% = 5,260. 90% = 4,734; through Sep 15 three of four installments are due: 3,550.50. Paid 1,000 on Apr 15, so 2,550.50 more. Cover-everything amount 5,260 - 1,000 = 4,260. Kansas tax 2,548.313 (case 23); 90% = 2,293.4817; three quarters 1,720.1113; paid 500, so 1,220.1113 more; cover-everything 2,048.313. Income arrives evenly, so annualizing changes nothing. The 500 Kansas payment dated in 2026 counts toward this year\'s state income tax deduction (standard deduction, so no federal saving).',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, usTreasuryInterest: 2000,
      fedEst: [{ amount: 1000, date: '2026-04-15' }], ksEst: [{ amount: 500, date: '2026-04-15' }] },
    expect: { 'fed.projectedTax': 5260, 'fed.requiredAnnual': 4734, 'fed.nextDue': '2026-09-15', 'fed.next.requiredRegular': 3550.5, 'fed.next.paid': 1000,
      'fed.next.shortRegular': 2550.5, 'fed.next.shortAnnualized': 2550.5, 'fed.nextPayment': 2550.5, 'fed.coverAll': 4260,
      'ks.projectedTax': 2548.313, 'ks.requiredAnnual': 2293.4817, 'ks.nextDue': '2026-09-15', 'ks.next.requiredRegular': 1720.1113, 'ks.next.paid': 500,
      'ks.nextPayment': 1220.1113, 'ks.coverAll': 2048.313, 'saltTip.counted': 500, 'saltTip.extraPayment': 2048.313, 'saltTip.federalSaving': 0 },
    tol: 0.01
  },
  {
    id: 55, name: 'Payment planner: paying the Kansas balance before year-end lowers federal tax when itemizing', year: 2026, kind: 'payplan', asOf: '2026-12-01',
    note: 'MFJ with real estate tax 20,000 and mortgage interest 30,000 (itemized 50,000 vs a 35,500 standard deduction) and no state income tax counted yet. Adding the projected Kansas tax to this year\'s state income tax deduction raises the SALT deduction (cap 40,400, not reached), so federal tax falls and the extra payment equals the whole projected Kansas tax.',
    input: { filingStatus: 'mfj', birthYear: 1960, spouseBirthYear: 1960, pension: 300000, realEstateTax: 20000, mortgageInterest: 30000 },
    expect: { 'saltTip.counted': 0, 'saltTip.extraPayment': { gt: 0 }, 'saltTip.federalSaving': { gt: 0 }, 'saltTip.itemizesAfter': true,
      'saltTip.deductionBefore': 20000, 'fed.nextDue': '2027-01-15' }
  },
  {
    id: 86, name: 'Payment planner: simple dividend totals are used as they are and the log is set aside', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Simple totals 6,000 / 4,000. The logged 1,000 is not added, even on the pace setting, so the yearly figure stays 6,000.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, divEntry: 'simple', divOrdinary: 6000, divQualified: 4000,
      divLog: [{ date: '2026-03-10', name: 'Fund A', ordinary: 1000, qualified: 800 }], divProj: { mode: 'pace' } },
    expect: { 'dividends.annualOrdinary': 6000, 'dividends.annualQualified': 4000, 'dividends.receivedOrdinary': 0 },
    warnings: ['div-log-simple-mode']
  },
  {
    id: 90, name: 'Payment planner: a blank qualified amount takes the holding percentage', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Fund A is 90% qualified. 1,000 logged with qualified blank = 900. Pace factor 365 / 73 = 5: 5,000 / 4,500.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, holdings: [{ name: 'Fund A', ordinary: 4000, qualified: 90, qualMode: 'pct' }],
      divLog: [{ date: '2026-03-10', name: 'fund a', ordinary: 1000, qualified: '' }], divProj: { mode: 'pace' } },
    expect: { 'dividends.receivedQualified': 900, 'dividends.annualOrdinary': 5000, 'dividends.annualQualified': 4500 }
  },
  {
    id: 91, name: 'Payment planner: blank uses the dollar share; a typed zero stays zero', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'Fund A is 3,000 / 4,000 = 75% qualified. 1,000 blank = 750; 400 typed 0 = 0. Received 1,400 / 750; pace x 5 = 7,000 / 3,750.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, holdings: [{ name: 'Fund A', ordinary: 4000, qualified: 3000 }],
      divLog: [{ date: '2026-02-10', name: 'Fund A', ordinary: 1000 }, { date: '2026-03-10', name: 'Fund A', ordinary: 400, qualified: '0' }], divProj: { mode: 'pace' } },
    expect: { 'dividends.receivedOrdinary': 1400, 'dividends.receivedQualified': 750, 'dividends.annualOrdinary': 7000, 'dividends.annualQualified': 3750 }
  },
  {
    id: 92, name: 'Payment planner: blank qualified with no matching holding is counted as not qualified and flagged', year: 2026, kind: 'payplan', asOf: '2026-03-14',
    note: 'No holding named Fund Z, so there is no percentage to use.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, divEntry: 'detail',
      divLog: [{ date: '2026-03-10', name: 'Fund Z', ordinary: 1000 }], divProj: { mode: 'none' } },
    expect: { 'dividends.annualOrdinary': 1000, 'dividends.annualQualified': 0 },
    warnings: ['div-log-no-share']
  }
);
