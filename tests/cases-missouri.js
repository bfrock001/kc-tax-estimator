/* Missouri nonresident cases 30-32. Exact-rate mode. Fictional figures. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 30, name: 'Nonresident with Missouri-source wages only: 100%', year: 2026, kind: 'all',
    note: 'Federal tax 3,820. MO AGI 50,000 is in the 25% tier: deduction 955. Taxable 32,945; tax 263 + 4.7% x 23,509 = 1,367.923.',
    input: { filingStatus: 'single', birthYear: 2000, wages: 50000, moWages: 50000, workState: 'MO' },
    expect: { 'fed.incomeTax': 3820, 'mo.moAgi': 50000, 'mo.federalTaxPct': 0.25, 'mo.federalTaxDeduction': 955, 'mo.taxableIncome': 32945,
      'mo.taxAsResident': 1367.923, 'mo.incomePct': 1, 'mo.moTax': 1367.923, 'mo.mustFile': true }
  },
  {
    id: 31, name: 'Missouri wages plus Kansas-source interest: percentage below 100%', year: 2026, kind: 'all',
    note: 'MO AGI 57,000; 15% x 4,660 = 699; taxable 40,201; resident tax 1,708.955. 50,000/57,000 = 87.72% rounds to 88%: 1,503.8804.',
    input: { filingStatus: 'single', birthYear: 2000, wages: 50000, moWages: 50000, workState: 'MO', interest: 7000 },
    expect: { 'fed.incomeTax': 4660, 'mo.federalTaxDeduction': 699, 'mo.taxableIncome': 40201, 'mo.taxAsResident': 1708.955,
      'mo.incomePctUnrounded': { approx: 0.877193, tol: 0.000001 }, 'mo.incomePct': 0.88, 'mo.moTax': 1503.8804 }
  },
  {
    id: 32, name: 'Same Missouri taxable income, single: status-independent brackets (A)', year: 2026, kind: 'all',
    note: 'MO AGI 150,000 is over 125,000, so no federal tax deduction. Taxable 150,000-16,100 = 133,900; tax 263 + 4.7% x 124,464 = 6,112.808.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 150000, moWages: 150000, workState: 'MO' },
    expect: { 'mo.federalTaxDeduction': 0, 'mo.taxableIncome': 133900, 'mo.taxAsResident': 6112.808 }
  },
  {
    id: 32.5, name: 'Same Missouri taxable income, married filing jointly: identical tax (B)', year: 2026, kind: 'all',
    note: 'MO AGI 166,100 - 32,200 = 133,900, the same taxable income as case 32, so the same 6,112.808.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 166100, moWages: 166100, workState: 'MO' },
    expect: { 'mo.federalTaxDeduction': 0, 'mo.taxableIncome': 133900, 'mo.taxAsResident': 6112.808 }
  },
  {
    id: 72, name: 'Missouri 2027 chart: top bracket reached, no federal tax deduction over 125,000', year: 2027, kind: 'all',
    note: 'MO AGI 150,000 is over 125,000, so no federal tax deduction. Taxable 150,000 - 16,600 = 133,400. Tax 271 + 4.7% x (133,400 - 9,744) = 271 + 5,811.832 = 6,082.832.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 150000, moWages: 150000, workState: 'MO' },
    expect: { 'mo.federalTaxDeduction': 0, 'mo.taxableIncome': 133400, 'mo.taxAsResident': 6082.832 }
  }
);
