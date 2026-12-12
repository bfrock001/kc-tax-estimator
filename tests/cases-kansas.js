/* Kansas cases 22-29 (resident K-40). Exact-rate mode. Fictional figures. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 22, name: 'Social Security fully subtracted', year: 2026, kind: 'all',
    note: 'Federal AGI 78,100 includes 28,100 of Social Security (case 10). KAGI 50,000. Deduction 8,240 + 2 x 700; exemption 18,320. Taxable 22,040 x 5.2% = 1,146.08.',
    input: { filingStatus: 'mfj', birthYear: 1959, spouseBirthYear: 1959, ssBenefits: 30000, spouseSsBenefits: 10000, pension: 50000 },
    expect: { 'fed.agi': 78100, 'ks.subtractions.socialSecurity': 28100, 'ks.kagi': 50000, 'ks.standard.total': 9640,
      'ks.exemption': 18320, 'ks.taxableIncome': 22040, 'ks.tax': 1146.08 }
  },
  {
    id: 23, name: 'U.S. government obligation interest subtracted, direct holding', year: 2026, kind: 'all',
    note: 'Treasury interest 2,000 is in federal AGI (62,000) and subtracted for Kansas: KAGI 60,000. Taxable 60,000-3,605-9,160 = 47,235. Tax 23,000 x 5.2% + 24,235 x 5.58% = 2,548.313.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, usTreasuryInterest: 2000 },
    expect: { 'fed.agi': 62000, 'ks.subtractions.usgoDirect': 2000, 'ks.subtractions.usgoFunds': 0, 'ks.kagi': 60000,
      'ks.taxableIncome': 47235, 'ks.tax': 2548.313 }
  },
  {
    id: 24, name: 'Fund dividends with a USGO percentage: partial subtraction', year: 2026, kind: 'all',
    note: 'Treasury fund 5,000 x 90% = 4,500 subtracted; the stock fund (0%) adds nothing. Federal AGI 68,000; KAGI 63,500.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, holdings: [
      { name: 'Treasury bill ETF', ordinary: 5000, qualified: 0, usgoPct: 90, treasuryFund: true },
      { name: 'Stock index fund', ordinary: 3000, qualified: 2500, usgoPct: 0 }] },
    expect: { 'fed.agi': 68000, 'ks.subtractions.usgoFunds': 4500, 'ks.subtractions.usgo': 4500, 'ks.kagi': 63500 }
  },
  {
    id: 25, name: 'Out-of-state municipal interest added back', year: 2026, kind: 'all',
    note: 'Non-Kansas muni interest 3,000 is federally exempt but taxable to Kansas.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, taxExemptNonKS: 3000 },
    expect: { 'fed.agi': 60000, 'ks.additions.muniAddback': 3000, 'ks.kagi': 63000 }
  },
  {
    id: 26, name: 'Kansas municipal interest not added back', year: 2026, kind: 'all',
    note: 'Kansas-issuer muni interest stays exempt in Kansas.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, taxExemptKS: 3000 },
    expect: { 'fed.taxExemptInterest': 3000, 'ks.additions.muniAddback': 0, 'ks.kagi': 60000 }
  },
  {
    id: 27, name: 'Decoupling: Kansas itemizes while federal takes the standard deduction', year: 2026, kind: 'all',
    note: 'Federal itemized 7,500 SALT + 9,000 + (4,000 - 600 floor) = 19,900 < 32,200, so standard. Kansas Schedule A: 7,500 + 9,000 + 4,000 (no floor) = 20,500 > 8,240. Taxable 120,000-20,500-18,320 = 81,180. Tax 2,392 + 35,180 x 5.58% = 4,355.044.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 120000, realEstateTax: 6000, personalPropertyTax: 1500,
      mortgageInterest: 9000, charityCash: 4000 },
    expect: { 'fed.itemized.total': 19900, 'fed.itemizes': false, 'ks.itemized.taxes': 7500, 'ks.itemized.charity': 4000, 'ks.itemized.total': 20500,
      'ks.itemizes': true, 'ks.decoupled': true, 'ks.taxableIncome': 81180, 'ks.tax': 4355.044 },
    warnings: ['ks-decoupled']
  },
  {
    id: 28, name: 'Credit for tax paid to Missouri, limited by Kansas tax on the same income', year: 2026, kind: 'all',
    note: 'Missouri wages 80,000 + interest 20,000. Federal tax 13,170. MO: 15% x 13,170 = 1,975.50 deduction; taxable 81,924.50; resident tax 263 + 4.7% x 72,488.50 = 3,669.9615; x 80% = 2,935.9692. Kansas (with a 40,000 Kansas-only subtraction): KAGI 60,000, tax 2,548.313. Credit limited to 2,548.313 x min(80,000, 60,000)/60,000 = 2,548.313.',
    input: { filingStatus: 'single', birthYear: 2000, wages: 80000, moWages: 80000, workState: 'MO', interest: 20000, ksOtherSubtractions: 40000 },
    expect: { 'fed.incomeTax': 13170, 'mo.federalTaxDeduction': 1975.5, 'mo.taxableIncome': 81924.5, 'mo.taxAsResident': 3669.9615,
      'mo.incomePct': 0.8, 'mo.moTax': 2935.9692, 'ks.kagi': 60000, 'ks.tax': 2548.313, 'ks.credit.paid': 2935.9692, 'ks.credit.pct': 1,
      'ks.credit.maxCredit': 2548.313, 'ks.credit.credit': 2548.313, 'ks.credit.limited': true, 'ks.taxAfterCredits': 0 }
  },
  {
    id: 29, name: 'Credit including unrefunded KCMO earnings tax', year: 2026, kind: 'all',
    note: 'No day counts, so no nonresident refund: all 800 of KCMO tax stays paid and joins the credit. MO tax 2,760.9795 + KCMO 800 = 3,560.9795 < Kansas limit 3,664.313. Kansas tax after credit 103.3335.',
    input: { filingStatus: 'single', birthYear: 2000, wages: 80000, moWages: 80000, workState: 'MO', worksInKCMO: true, localWagesKCMO: 80000, kcmoWithheld: 800 },
    expect: { 'fed.incomeTax': 8770, 'mo.moTax': 2760.9795, 'kcmo.creditableTax': 800, 'ks.tax': 3664.313, 'ks.credit.moTax': 2760.9795,
      'ks.credit.kcmoTax': 800, 'ks.credit.paid': 3560.9795, 'ks.credit.credit': 3560.9795, 'ks.credit.limited': false, 'ks.taxAfterCredits': 103.3335 }
  },
  {
    id: 68, name: 'First-time home buyer account contribution subtracted (single, at the annual limit)', year: 2026, kind: 'all',
    note: 'Wages 60,000 = federal AGI (the contribution is not a federal deduction). Subtract 3,000: KAGI 57,000. Taxable 57,000 - 3,605 - 9,160 = 44,235. Tax 23,000 x 5.2% + 21,235 x 5.58% = 1,196 + 1,184.913 = 2,380.913.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, ksFthbContribution: 3000 },
    expect: { 'fed.agi': 60000, 'ks.subtractions.homeBuyer': 3000, 'ks.subtractions.homeBuyerLimit': 3000, 'ks.kagi': 57000, 'ks.taxableIncome': 44235, 'ks.tax': 2380.913 }
  },
  {
    id: 69, name: 'First-time home buyer account contribution above the annual limit is capped and warned', year: 2026, kind: 'all',
    note: 'Single, 4,000 contributed but the annual limit is 3,000, so only 3,000 is subtracted. Same result as the case above (KAGI 57,000, tax 2,380.913) plus a warning.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000, ksFthbContribution: 4000 },
    expect: { 'ks.subtractions.homeBuyerEntered': 4000, 'ks.subtractions.homeBuyer': 3000, 'ks.kagi': 57000, 'ks.tax': 2380.913 },
    warnings: ['ks-fthb-over-limit']
  },
  {
    id: 70, name: 'First-time home buyer account contribution, married filing jointly, under the joint limit', year: 2026, kind: 'all',
    note: 'Joint limit is 6,000; 5,000 is fully subtracted. Wages 90,000 = federal AGI. KAGI 85,000. Taxable 85,000 - 8,240 - 18,320 = 58,440. Tax 46,000 x 5.2% + 12,440 x 5.58% = 2,392 + 694.152 = 3,086.152.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1982, wages: 90000, ksFthbContribution: 5000 },
    expect: { 'fed.agi': 90000, 'ks.subtractions.homeBuyer': 5000, 'ks.subtractions.homeBuyerLimit': 6000, 'ks.kagi': 85000, 'ks.taxableIncome': 58440, 'ks.tax': 3086.152 }
  },
  {
    id: 71, name: 'Kansas 2027 single: statutory deduction and exemption with the 2027 K-40ES rates', year: 2027, kind: 'all',
    note: 'Wages 60,000. Taxable 60,000 - 3,605 - 9,160 = 47,235. Tax 23,000 x 5.2% + 24,235 x 5.58% = 1,196 + 1,352.313 = 2,548.313.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 60000 },
    expect: { 'ks.kagi': 60000, 'ks.deduction': 3605, 'ks.exemption': 9160, 'ks.taxableIncome': 47235, 'ks.tax': 2548.313 }
  }
);
