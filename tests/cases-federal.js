/* Federal cases 1-21. Expected values are hand-computed from the 2026 (or 2027) config; the
 * arithmetic is shown in each note so a reviewer can check it without running anything.
 * All people and figures are fictional. */
(globalThis.TEST_CASES = globalThis.TEST_CASES || []).push(
  {
    id: 1, name: 'Single, standard deduction, wages only (Tax Table lookup)', year: 2026, kind: 'federal', exact: false,
    note: 'Taxable 60,000-16,100 = 43,900. Table row 43,900-43,950, midpoint 43,925: 1,240 + 31,525 x 12% = 5,023.',
    input: { filingStatus: 'single', birthYear: 1990, wages: 60000 },
    expect: { agi: 60000, 'standard.total': 16100, deduction: 16100, itemizes: false, 'senior.total': 0,
      taxableIncome: 43900, 'tax.method': 'Tax Table', incomeTax: 5023, totalTax: 5023 }
  },
  {
    id: 2, name: 'MFJ, one spouse 65 and one 62: per-person age add-on', year: 2026, kind: 'federal',
    note: 'SD 32,200 + 1 x 1,650. Senior deduction 6,000 for the one 65+. Taxable 80,000-33,850-6,000 = 40,150; tax 2,480 + 15,350 x 12% = 4,322.',
    input: { filingStatus: 'mfj', birthYear: 1961, spouseBirthYear: 1964, pension: 80000 },
    expect: { 'standard.count65': 1, 'standard.add65': 1650, 'standard.total': 33850, 'senior.total': 6000,
      totalDeductions: 39850, taxableIncome: 40150, incomeTax: 4322 }
  },
  {
    id: 3, name: 'MFJ both 65+ in the 2027 config: $12,000 senior deduction', year: 2027, kind: 'federal',
    note: 'The 2027 age-65 add-on is not published in this scaffold; the test patches 1,650 (2026 value) so the case can run. SD 33,200 + 3,300; senior 2 x 6,000. Taxable 100,000-36,500-12,000 = 51,500; tax 2,560 + 25,900 x 12% = 5,668.',
    patch: { 'federal.age65Additional.mfj': 1650, 'federal.age65Additional.single': 2050 },
    input: { filingStatus: 'mfj', birthYear: 1958, spouseBirthYear: 1958, pension: 100000 },
    expect: { 'standard.total': 36500, 'senior.total': 12000, 'senior.maxTotal': 12000, taxableIncome: 51500, incomeTax: 5668 }
  },
  {
    id: 4, name: 'Senior deduction mid phase-out', year: 2026, kind: 'federal',
    note: 'MAGI 95,000, excess 20,000 x 6% = 1,200; 6,000-1,200 = 4,800. Taxable 95,000-18,150-4,800 = 72,050; tax 5,800 + 21,650 x 22% = 10,563.',
    input: { filingStatus: 'single', birthYear: 1958, pension: 95000 },
    expect: { 'senior.excess': 20000, 'senior.reductionPerPerson': 1200, 'senior.total': 4800, taxableIncome: 72050, incomeTax: 10563 }
  },
  {
    id: 5, name: 'Senior deduction fully phased out (floor at zero)', year: 2026, kind: 'federal',
    note: 'Excess 105,000 x 6% = 6,300 > 6,000, so zero. Fully phased out at 75,000 + 6,000/0.06 = 175,000. Taxable 161,850; tax 17,966 + 56,150 x 24% = 31,442.',
    input: { filingStatus: 'single', birthYear: 1958, pension: 180000 },
    expect: { 'senior.total': 0, 'senior.fullyPhasedOutAt': 175000, taxableIncome: 161850, incomeTax: 31442 }
  },
  {
    id: 6, name: 'Qualified dividends entirely inside the 0% band', year: 2026, kind: 'federal',
    note: 'AGI 100,000; deductions 35,500 + 12,000; taxable 52,500 = 32,500 ordinary + 20,000 preferential. 0% band reaches 98,900, so all 20,000 at 0%. Tax on 32,500 = 2,480 + 7,700 x 12% = 3,404.',
    input: { filingStatus: 'mfj', birthYear: 1960, spouseBirthYear: 1960, pension: 80000,
      holdings: [{ name: 'Index fund', ordinary: 20000, qualified: 20000 }] },
    expect: { agi: 100000, taxableIncome: 52500, ordinaryTaxable: 32500, preferentialIncome: 20000,
      'tax.pref0': 20000, 'tax.pref15': 0, 'tax.prefTax': 0, 'tax.ordinaryTax': 3404, incomeTax: 3404 }
  },
  {
    id: 7, name: 'Stacking: a conversion pushes part of the dividends into 15%', year: 2026, kind: 'federal',
    note: 'Add a 60,000 conversion. AGI 160,000; senior 2 x (6,000 - 600) = 10,800; taxable 113,700 = 93,700 ordinary + 20,000 pref. 0% room 98,900-93,700 = 5,200; 14,800 at 15% = 2,220. Ordinary tax 2,480 + 68,900 x 12% = 10,748. Total 12,968.',
    input: { filingStatus: 'mfj', birthYear: 1960, spouseBirthYear: 1960, pension: 80000, rothConversion: 60000,
      holdings: [{ name: 'Index fund', ordinary: 20000, qualified: 20000 }] },
    expect: { agi: 160000, 'senior.total': 10800, taxableIncome: 113700, ordinaryTaxable: 93700,
      'tax.pref0': 5200, 'tax.pref15': 14800, 'tax.pref20': 0, 'tax.prefTax': 2220, 'tax.ordinaryTax': 10748, incomeTax: 12968 }
  },
  {
    id: 8, name: 'Social Security below the first threshold: none taxable', year: 2026, kind: 'federal',
    note: 'Half of 40,000 = 20,000 + pension 10,000 = 30,000, under 32,000.',
    input: { filingStatus: 'mfj', birthYear: 1959, spouseBirthYear: 1959, ssBenefits: 30000, spouseSsBenefits: 10000, pension: 10000 },
    expect: { 'ssWorksheet.l2': 20000, 'ssWorksheet.l7': 30000, ssTaxable: 0, agi: 10000 }
  },
  {
    id: 9, name: 'Social Security in the 50% tier', year: 2026, kind: 'federal',
    note: 'Provisional 40,000; 8,000 over 32,000; taxable = 50% x 8,000 = 4,000.',
    input: { filingStatus: 'mfj', birthYear: 1959, spouseBirthYear: 1959, ssBenefits: 30000, spouseSsBenefits: 10000, pension: 20000 },
    expect: { 'ssWorksheet.l7': 40000, 'ssWorksheet.l9': 8000, 'ssWorksheet.l11': 0, 'ssWorksheet.l14': 4000, ssTaxable: 4000, agi: 24000 }
  },
  {
    id: 10, name: 'Social Security in the 85% tier', year: 2026, kind: 'federal',
    note: 'Provisional 70,000: l9 38,000, l11 26,000, l14 6,000, l15 22,100, l16 28,100 < 85% x 40,000 = 34,000.',
    input: { filingStatus: 'mfj', birthYear: 1959, spouseBirthYear: 1959, ssBenefits: 30000, spouseSsBenefits: 10000, pension: 50000 },
    expect: { 'ssWorksheet.l7': 70000, 'ssWorksheet.l11': 26000, 'ssWorksheet.l15': 22100, 'ssWorksheet.l16': 28100, ssTaxable: 28100, agi: 78100 }
  },
  {
    id: 11, name: 'Tax-exempt interest alone pushes Social Security across a tier', year: 2026, kind: 'federal',
    note: 'Without the 5,000 of muni interest provisional income is 30,000 (none taxable). With it, 35,000: 3,000 over, 1,500 taxable. IRMAA MAGI adds the muni interest back.',
    input: { filingStatus: 'mfj', birthYear: 1959, spouseBirthYear: 1959, ssBenefits: 30000, spouseSsBenefits: 10000, pension: 10000, taxExemptNonKS: 5000 },
    expect: { 'ssWorksheet.l4': 5000, 'ssWorksheet.l7': 35000, ssTaxable: 1500, agi: 11500, magiIrmaa: 16500 }
  },
  {
    id: 12, name: 'NIIT with investment income less than the MAGI excess', year: 2026, kind: 'federal',
    note: 'MAGI 260,000, excess over 200,000 = 60,000; NII 10,000; 3.8% x 10,000 = 380.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 250000, interest: 10000 },
    expect: { 'niit.nii': 10000, 'niit.excess': 60000, 'niit.base': 10000, 'niit.tax': 380 }
  },
  {
    id: 13, name: 'NIIT with investment income greater than the MAGI excess', year: 2026, kind: 'federal',
    note: 'MAGI 220,000, excess 20,000; NII 30,000; 3.8% x 20,000 = 760.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 190000, interest: 30000 },
    expect: { 'niit.nii': 30000, 'niit.excess': 20000, 'niit.base': 20000, 'niit.tax': 760 }
  },
  {
    id: 14, name: 'Itemized just above the standard deduction plus the non-itemizer gift deduction: automatic choice', year: 2026, kind: 'federal',
    note: 'Real estate 6,000 + mortgage 28,000 + charity 2,000 - 0.5% x 150,000 (750) = 35,250. The standard side is 32,200 + 2,000 non-itemizer cash gifts = 34,200, so itemizing wins by 1,050.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 150000, realEstateTax: 6000, mortgageInterest: 28000, charityCash: 2000 },
    expect: { 'itemized.salt.deduction': 6000, 'itemized.charity.floor': 750, 'itemized.charity.deduction': 1250, 'itemized.total': 35250,
      itemizes: true, deduction: 35250, deductionMargin: 1050, nonItemizerCharity: 0, taxableIncome: 114750 }
  },
  {
    id: 15, name: 'Medical expenses just below the 7.5% floor', year: 2026, kind: 'federal',
    note: 'Floor 7.5% x 100,000 = 7,500; expenses 7,499.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, doctorOther: 7499 },
    expect: { 'itemized.medical.floor': 7500, 'itemized.medical.total': 7499, 'itemized.medical.deduction': 0, 'itemized.medical.clearedFloor': false }
  },
  {
    id: 16, name: 'Medical expenses just above the floor, with mileage and a capped LTC premium', year: 2026, kind: 'federal',
    note: '100 mi x 20.5c + 100 mi x 23.5c = 44. LTC premium 1,000 capped at 930 (age 46). Total 7,600 + 44 + 930 = 8,574; over 7,500 by 1,074.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, doctorOther: 7600, medicalMiles: [100, 100], ltcPremiumsYou: 1000 },
    expect: { 'itemized.medical.mileage': 44, 'itemized.medical.ltcYou': 930, 'itemized.medical.total': 8574, 'itemized.medical.deduction': 1074 }
  },
  {
    id: 17, name: 'Charitable gift entirely consumed by the 0.5% floor', year: 2026, kind: 'federal',
    note: 'Floor 0.5% x 100,000 = 500 > 400 gift, so the itemized charity line is zero. The filer takes the standard deduction, so the non-itemizer cash deduction (cap 1,000) allows 400.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 100000, charityCash: 400 },
    expect: { 'itemized.charity.floor': 500, 'itemized.charity.deduction': 0, itemizes: false, nonItemizerCharity: 400, taxableIncome: 83500 }
  },
  {
    id: 18, name: 'SALT above the cap, with the cap reduced by the income phase-out', year: 2026, kind: 'federal',
    note: 'SALT paid 30,000 + 15,000 = 45,000. AGI 550,000 is 45,000 over 505,000: cap 40,400 - 30% x 45,000 = 26,900.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 550000, realEstateTax: 30000, ksWithholding: 15000 },
    expect: { 'itemized.salt.stateLocalIncome': 15000, 'itemized.salt.total': 45000, 'itemized.salt.cap': 26900, 'itemized.salt.deduction': 26900 }
  },
  {
    id: 19, name: 'Conversion from an IRA with after-tax basis: Form 8606 pro-rata', year: 2026, kind: 'federal',
    note: 'Basis 20,000 / (150,000 year-end + 50,000 converted) = 10%. 5,000 of the conversion is tax-free; 15,000 basis carries forward.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1962, rothConversion: 50000, iraBasis: 20000, iraYearEndBalance: 150000 },
    expect: { 'form8606.ratio': 0.1, 'form8606.nontaxableConversion': 5000, 'form8606.taxableConversion': 45000, 'form8606.remainingBasis': 15000,
      iraGross: 50000, iraTaxable: 45000 }
  },
  {
    id: 20, name: 'Same, plus an inherited IRA that must be excluded from the 8606 denominator', year: 2026, kind: 'federal',
    note: 'The 300,000 inherited balance does not enter the ratio, which stays 10%. Its 10,000 distribution is fully taxable.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1962, rothConversion: 50000, iraBasis: 20000, iraYearEndBalance: 150000,
      inheritedIraBalance: 300000, inheritedIraDist: 10000 },
    expect: { 'form8606.ratio': 0.1, 'form8606.taxableConversion': 45000, iraGross: 60000, iraTaxable: 55000 }
  },
  {
    id: 21, name: 'Net capital loss above $3,000: limit and carryforward', year: 2026, kind: 'federal',
    note: 'ST -2,000; LT -6,000 - 1,000 carried in = -7,000; net -9,000. 3,000 allowed, using the ST loss first: ST carryover 0, LT carryover 6,000.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 80000, stGain: -2000, ltGain: -6000, ltCarryover: 1000 },
    expect: { 'scheduleD.netST': -2000, 'scheduleD.netLT': -7000, 'scheduleD.net': -9000, 'scheduleD.allowedLoss': 3000, capitalGain: -3000,
      'scheduleD.stCarryoverOut': 0, 'scheduleD.ltCarryoverOut': 6000, 'scheduleD.carryoverOut': 6000, agi: 77000 }
  },
  {
    id: 44, name: 'NIIT line 9b: itemizing deducts the state income tax allocable to investment income', year: 2026, kind: 'federal',
    note: 'AGI 260,000 + 40,000 = 300,000. SALT 20,000 + 5,000 = 25,000 under the 40,400 cap, so fully deducted; itemized 25,000 + 30,000 mortgage = 55,000 > 32,200. Allocable state tax 20,000 x (40,000 / 300,000) = 2,666.67. NII 40,000 - 2,666.67 = 37,333.33; excess 50,000; NIIT 3.8% x 37,333.33 = 1,418.67.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 260000, interest: 40000, ksWithholding: 20000, realEstateTax: 5000, mortgageInterest: 30000 },
    expect: { itemizes: true, 'itemized.salt.deduction': 25000, 'niit.investmentIncome': 40000, 'niit.stateTaxAllocable': { approx: 2666.6667, tol: 0.01 },
      'niit.nii': { approx: 37333.3333, tol: 0.01 }, 'niit.base': { approx: 37333.3333, tol: 0.01 }, 'niit.tax': { approx: 1418.6667, tol: 0.01 } }
  },
  {
    id: 45, name: 'NIIT line 9b is zero when taking the standard deduction', year: 2026, kind: 'federal',
    note: 'Same income, but only 20,000 of state tax and nothing else to itemize: 20,000 < 32,200 standard, so no deduction and no line 9b. NII stays 40,000; NIIT 3.8% x 40,000 = 1,520.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 260000, interest: 40000, ksWithholding: 20000 },
    expect: { itemizes: false, 'niit.stateTaxAllocable': 0, 'niit.nii': 40000, 'niit.tax': 1520 }
  },
  {
    id: 48, name: 'Itemized above the standard deduction but below standard plus the non-itemizer gift deduction', year: 2026, kind: 'federal',
    note: 'Itemized 6,000 + 25,000 + (2,000 - 750) = 32,250 beats the 32,200 standard deduction by 50, but the standard side also gets the 2,000 non-itemizer cash-gift deduction (34,200). Standard wins: taxable 150,000 - 32,200 - 2,000 = 115,800. Margin 32,250 - 34,200 = -1,950.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 150000, realEstateTax: 6000, mortgageInterest: 25000, charityCash: 2000 },
    expect: { 'itemized.total': 32250, itemizes: false, deduction: 32200, deductionMargin: -1950, nonItemizerCharity: 2000, taxableIncome: 115800 }
  },
  {
    id: 46, name: 'NIIT line 9b: only the part of the state tax the SALT cap allows', year: 2026, kind: 'federal',
    note: 'AGI 560,000 + 40,000 = 600,000. SALT 30,000 + 10,000 = 40,000; cap 40,400 - 30% x (600,000 - 505,000) = 11,900, so 29.75% of it is deducted; itemized 11,900 + 30,000 mortgage = 41,900 > 32,200. Allocable state tax 30,000 x 0.2975 x (40,000 / 600,000) = 595. NII 39,405; excess 350,000; NIIT 3.8% x 39,405 = 1,497.39.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 560000, interest: 40000, ksWithholding: 30000, realEstateTax: 10000, mortgageInterest: 30000 },
    expect: { itemizes: true, 'itemized.salt.cap': 11900, 'itemized.salt.deduction': 11900, 'niit.stateTaxAllocable': { approx: 595, tol: 0.01 },
      'niit.nii': { approx: 39405, tol: 0.01 }, 'niit.tax': { approx: 1497.39, tol: 0.01 } }
  },
  {
    id: 56, name: 'Balance before the conversion gives the same Form 8606 result as the Dec 31 value', year: 2026, kind: 'federal',
    note: 'Same facts as case 19 stated as balance before the conversion: 200,000 - 50,000 converted = 150,000 on December 31, so the ratio is 20,000 / 200,000 = 10% and 45,000 is taxable.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1962, rothConversion: 50000, iraBasis: 20000, iraBalanceBefore: 200000 },
    expect: { 'form8606.yearEndBalance': 150000, 'form8606.ratio': 0.1, 'form8606.taxableConversion': 45000, 'form8606.remainingBasis': 15000 }
  },
  {
    id: 57, name: 'Balance before the conversion also nets out an IRA distribution', year: 2026, kind: 'federal',
    note: 'Balance before 200,000 less 50,000 converted and 10,000 distributed leaves 140,000 on December 31. Ratio 20,000 / (140,000 + 10,000 + 50,000) = 10%: 5,000 of the conversion and 1,000 of the distribution are tax-free, so 45,000 + 9,000 are taxable.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1962, rothConversion: 50000, iraDist: 10000, iraBasis: 20000, iraBalanceBefore: 200000 },
    expect: { 'form8606.yearEndBalance': 140000, 'form8606.ratio': 0.1, 'form8606.taxableConversion': 45000, 'form8606.taxableDistribution': 9000 }
  },
  {
    id: 58, name: 'Spouse HSA, family coverage: the two of you share one family limit', year: 2026, kind: 'federal',
    note: 'Ages 64 and 62, so both add the 1,000 catch-up: 8,750 + 1,000 + 1,000 = 10,750 combined. Each puts in 5,400 (10,800 total), which is under each account\'s own cap of 9,750 but 50 over the combined limit. Deduction 10,750, excess 50, AGI 100,000 - 10,750 = 89,250.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'family', spouseHasHsa: true, hsaDirect: 5400, spouseHsaDirect: 5400, wages: 100000 },
    expect: { 'hsa.shared': true, 'hsa.limit': 10750, 'hsa.deductible': 10750, 'hsa.excess': 50, adjustments: 10750, agi: 89250 },
    warnings: ['hsa-over-limit']
  },
  {
    id: 59, name: 'Spouse HSA, family coverage: an uneven split is fine up to each account\'s own cap', year: 2026, kind: 'federal',
    note: 'Combined limit 10,750. You deposit 9,000 and your spouse 1,750 = 10,750. Your cap is 8,750 + 1,000 = 9,750, so 9,000 fits. Everything is deductible and there is no excess. A split of 10,500 and 250 would put 750 over your own account\'s cap: deduction 9,750 + 250 = 10,000, excess 750 (next case).',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'family', spouseHasHsa: true, hsaDirect: 9000, spouseHsaDirect: 1750, wages: 100000 },
    expect: { 'hsa.limit': 10750, 'hsa.deductible': 10750, 'hsa.excess': 0, agi: 89250 }
  },
  {
    id: 60, name: 'Spouse HSA, family coverage: one account over its own cap even though the total fits', year: 2026, kind: 'federal',
    note: 'You deposit 10,500 and your spouse 250 (total 10,750, equal to the combined limit). Your account may hold at most 8,750 + 1,000 = 9,750, so 750 is excess. Deductible: 9,750 + 250 = 10,000, below the combined 10,750, so no further cut.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'family', spouseHasHsa: true, hsaDirect: 10500, spouseHsaDirect: 250, wages: 100000 },
    expect: { 'hsa.deductible': 10000, 'hsa.excess': 750, adjustments: 10000, agi: 90000 },
    warnings: ['hsa-over-limit']
  },
  {
    id: 61, name: 'Spouse HSA, separate self-only plans: each of you has your own limit', year: 2026, kind: 'federal',
    note: 'Each is 55 or older, so each limit is 4,400 + 1,000 = 5,400 and the two add to 10,800. 5,400 each is fully deductible with no excess. If each put in 5,500 instead, each would be 100 over: excess 200, deduction 10,800.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'self', spouseHasHsa: true, hsaDirect: 5400, spouseHsaDirect: 5400, wages: 100000 },
    expect: { 'hsa.shared': false, 'hsa.limit': 10800, 'hsa.deductible': 10800, 'hsa.excess': 0, adjustments: 10800, agi: 89200 }
  },
  {
    id: 62, name: 'Spouse HSA, separate self-only plans: each account is tested alone', year: 2026, kind: 'federal',
    note: 'Each put in 5,500 against a 5,400 limit: each is 100 over, so excess 200 and the deduction is 5,400 + 5,400 = 10,800. One account\'s room cannot cover the other\'s excess when the plans are separate.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'self', spouseHasHsa: true, hsaDirect: 5500, spouseHsaDirect: 5500, wages: 100000 },
    expect: { 'hsa.deductible': 10800, 'hsa.excess': 200, agi: 89200 },
    warnings: ['hsa-over-limit']
  },
  {
    id: 63, name: 'Spouse HSA: the catch-up needs the spouse to be 55, and months prorate', year: 2026, kind: 'federal',
    note: 'Family coverage, you are 64 (catch-up) and your spouse is 46 (none): 8,750 + 1,000 = 9,750. Deposits 5,000 + 4,850 = 9,850 are 100 over: deduction 9,750, excess 100. Six eligible months would prorate a 9,750 + 1,000 limit to (8,750 + 1,000 + 1,000) x 6/12 = 5,375 when both are 55 or older (case 64).',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1980, hsaCoverage: 'family', spouseHasHsa: true, hsaDirect: 5000, spouseHsaDirect: 4850, wages: 100000 },
    expect: { 'hsa.limit': 9750, 'hsa.deductible': 9750, 'hsa.excess': 100, agi: 90250 },
    warnings: ['hsa-over-limit']
  },
  {
    id: 64, name: 'Spouse HSA, family coverage: six eligible months prorate the shared limit', year: 2026, kind: 'federal',
    note: '(8,750 + 1,000 + 1,000) x 6/12 = 5,375. Deposits of 3,000 + 2,375 = 5,375 are exactly at the limit: deduction 5,375, excess 0.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'family', hsaMonths: 6, spouseHasHsa: true, hsaDirect: 3000, spouseHsaDirect: 2375, wages: 100000 },
    expect: { 'hsa.limit': 5375, 'hsa.deductible': 5375, 'hsa.excess': 0, agi: 94625 }
  },
  {
    id: 65, name: 'Spouse HSA: payroll money counts toward the limit and a double entry is stopped', year: 2026, kind: 'federal',
    note: 'Separate self-only plans, spouse is 62 so the limit is 5,400. Spouse shows 3,000 through payroll AND 3,000 direct: 6,000 against 5,400 is 600 over. Only 5,400 - 3,000 = 2,400 of the direct money is deductible. The double entry is flagged as an error.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'self', spouseHasHsa: true, spouseHsaPayroll: 3000, spouseHsaDirect: 3000, wages: 100000 },
    expect: { 'hsa.deductible': 2400, 'hsa.excess': 600, agi: 97600 },
    warnings: ['hsa-double-dip', 'hsa-over-limit']
  },
  {
    id: 66, name: 'Spouse HSA figures are ignored when the box is not ticked, and for a single filer', year: 2026, kind: 'federal',
    note: 'Spouse boxes hold 5,000 but "my spouse also has an HSA" is off, so only your own 5,400 is deducted against your 5,400 limit. A single filer with the box ticked is treated the same way: 3,000 of spouse HSA money is not counted.',
    input: { filingStatus: 'mfj', birthYear: 1962, spouseBirthYear: 1964, hsaCoverage: 'self', spouseHasHsa: false, hsaDirect: 5400, spouseHsaDirect: 5000, wages: 100000 },
    expect: { 'hsa.limit': 5400, 'hsa.deductible': 5400, 'hsa.excess': 0, agi: 94600 }
  },
  {
    id: 67, name: 'Spouse HSA is not counted for a single filer', year: 2026, kind: 'federal',
    note: 'Single, 64, self-only: limit 4,400 + 1,000 = 5,400. The ticked spouse box and its 3,000 are ignored; your 4,000 is deducted. AGI 100,000 - 4,000 = 96,000.',
    input: { filingStatus: 'single', birthYear: 1962, hsaCoverage: 'self', spouseHasHsa: true, hsaDirect: 4000, spouseHsaDirect: 3000, wages: 100000 },
    expect: { 'hsa.limit': 5400, 'hsa.deductible': 4000, agi: 96000 }
  },
  {
    id: 73, name: 'QBI deduction on REIT dividends: below the cap', year: 2026, kind: 'federal',
    note: 'MFJ, AGI 100,000 + 10,000 dividends = 110,000; standard 32,200; taxable before QBI 77,800. Component 20% x 3,000 = 600. Cap 20% x (77,800 - 4,000 qualified) = 14,760. Deduction 600, taxable 77,200. Ordinary 73,200: 2,480 + 12% x 48,400 = 8,288; qualified 4,000 is in the 0% band (stack tops at 77,200 < 98,900).',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, holdings: [{ name: 'Fund', ordinary: 10000, qualified: 4000 }], section199aDividends: 3000 },
    expect: { 'qbi.component': 600, 'qbi.limit': 14760, 'qbi.deduction': 600, agi: 110000, totalDeductions: 32800, taxableIncome: 77200, incomeTax: 8288, totalTax: 8288 }
  },
  {
    id: 74, name: 'QBI deduction on REIT dividends: capped by taxable income less qualified dividends', year: 2026, kind: 'federal',
    note: 'Single, AGI 60,000 of dividends (20,000 qualified); standard 16,100; taxable before QBI 43,900. Component 20% x 60,000 = 12,000. Cap 20% x (43,900 - 20,000) = 4,780, so the cap binds. Taxable 39,120. Ordinary 19,120: 1,240 + 12% x 6,720 = 2,046.40; qualified 20,000 stays in the 0% band (39,120 < 49,450).',
    input: { filingStatus: 'single', birthYear: 1980, holdings: [{ name: 'Fund', ordinary: 60000, qualified: 20000 }], section199aDividends: 60000 },
    expect: { 'qbi.component': 12000, 'qbi.limit': 4780, 'qbi.deduction': 4780, taxableIncome: 39120, incomeTax: 2046.4, agi: 60000 }
  },
  {
    id: 75, name: 'QBI deduction does not change AGI, Kansas AGI or the senior-deduction MAGI', year: 2026, kind: 'federal',
    note: 'Same return as case 73 without and with 3,000 of REIT dividends: AGI and MAGI figures are identical (110,000); only taxable income differs (77,800 vs 77,200).',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, holdings: [{ name: 'Fund', ordinary: 10000, qualified: 4000 }], section199aDividends: 3000 },
    expect: { agi: 110000, magiSenior: 110000, magiNiit: 110000, taxableIncomeBeforeQbi: 77800, taxableIncome: 77200 }
  },
  {
    id: 76, name: 'Foreign tax credit at or below the direct limit needs no Form 1116', year: 2026, kind: 'federal',
    note: 'MFJ wages 100,000; taxable 67,800; tax 2,480 + 12% x 43,000 = 7,640. Foreign tax 450 is under the 600 MFJ limit, so the whole 450 is the credit: 7,640 - 450 = 7,190.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, foreignTaxPaid: 450 },
    expect: { incomeTax: 7640, 'foreignTax.direct': true, 'foreignTax.directLimit': 600, credits: 450, taxAfterCredits: 7190, totalTax: 7190 }
  },
  {
    id: 77, name: 'Foreign tax credit above the direct limit: Form 1116 income limit applies', year: 2026, kind: 'federal',
    note: 'Same return, tax 7,640, foreign tax 1,000 (over 600), foreign-source income 5,000. Base 100,000 - 32,200 = 67,800; limit 7,640 x 5,000 / 67,800 = 563.4218. Credit is the smaller of 1,000 and 563.4218; tax 7,640 - 563.4218 = 7,076.5782.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, foreignTaxPaid: 1000, foreignSourceIncome: 5000 },
    expect: { 'foreignTax.direct': false, 'foreignTax.base': 67800, 'foreignTax.limit': { approx: 563.4218, tol: 0.001 }, credits: { approx: 563.4218, tol: 0.001 }, totalTax: { approx: 7076.5782, tol: 0.001 } },
    warnings: ['ftc-form-1116']
  },
  {
    id: 78, name: 'Foreign tax credit above the direct limit with no foreign income given: full credit and a warning', year: 2026, kind: 'federal',
    note: 'Tax 7,640; foreign tax 1,000 over the 600 limit and no foreign-source income entered, so the limit cannot be checked. The whole 1,000 is allowed and the warning says so: 7,640 - 1,000 = 6,640.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, foreignTaxPaid: 1000 },
    expect: { 'foreignTax.direct': false, credits: 1000, totalTax: 6640 },
    warnings: ['ftc-limit-unchecked']
  },
  {
    id: 79, name: 'Foreign tax credit cannot exceed income tax', year: 2026, kind: 'federal',
    note: 'Single, wages 10,000 (taxable 0 after 16,100 standard deduction): tax 0, so a 250 credit (under the 300 direct limit) is limited to 0.',
    input: { filingStatus: 'single', birthYear: 1980, wages: 10000, foreignTaxPaid: 250 },
    expect: { incomeTax: 0, credits: 0, taxAfterCredits: 0, totalTax: 0 }
  },
  {
    id: 80, name: 'Missouri federal tax deduction uses federal tax before the foreign tax credit', year: 2026, kind: 'all',
    note: 'Federal tax before credits is 7,640 whatever the foreign tax paid; the credit lowers total tax only. Missouri applies RSMo 143.171, which leaves out the section 27 foreign tax credit, so the engine passes incomeTax (7,640) on to Missouri.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, moWages: 100000, workState: 'MO', foreignTaxPaid: 450 },
    expect: { 'fed.incomeTax': 7640, 'fed.taxAfterCredits': 7190, 'mo.federalTax': 7640 }
  },
  {
    id: 81, name: 'Simple dividend totals flow to the federal return and the state subtraction', year: 2026, kind: 'all',
    note: 'Totals 10,000 ordinary (4,000 qualified), 500 capital gain distributions, 3,000 from U.S. obligations. Kansas subtracts the 3,000 (usgoPct 30 of 10,000).',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, residence: 'KS', wages: 100000, divEntry: 'simple', divOrdinary: '10,000', divQualified: 4000, divCapGainDist: 500, divUsgo: 3000 },
    expect: { 'fed.ordinaryDividends': 10000, 'fed.qualifiedDividends': 4000, 'fed.capGainDistributions': 500, 'fed.agi': 110500, 'ks.subtractions.usgo': { approx: 3000, tol: 0.001 } }
  },
  {
    id: 82, name: 'By holding selected: simple totals are kept but not counted', year: 2026, kind: 'federal',
    note: 'Both kinds are filled in; detail is selected, so only the 2,000 row counts.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, divEntry: 'detail', divOrdinary: 9000, holdings: [{ name: 'Fund A', ordinary: 2000, qualified: 1000 }] },
    expect: { ordinaryDividends: 2000, qualifiedDividends: 1000 }
  },
  {
    id: 83, name: 'Simple totals selected: holding rows are kept but not counted', year: 2026, kind: 'federal',
    note: 'Only the 9,000 total counts; the 2,000 row is ignored.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, divEntry: 'simple', divOrdinary: 9000, holdings: [{ name: 'Fund A', ordinary: 2000, qualified: 1000 }] },
    expect: { ordinaryDividends: 9000, qualifiedDividends: 0 }
  },
  {
    id: 84, name: 'Inputs saved before the choice existed stay on holdings', year: 2026, kind: 'federal',
    note: 'No divEntry and one holding row: the row counts, a stray total does not.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, divOrdinary: 9000, holdings: [{ name: 'Fund A', ordinary: 2000, qualified: 1000 }] },
    expect: { ordinaryDividends: 2000 }
  },
  {
    id: 85, name: 'Simple totals: government-obligation and qualified amounts larger than ordinary are flagged', year: 2026, kind: 'federal',
    note: 'Ordinary 1,000, qualified 1,500, obligations 2,000: qualified is capped at 1,000 and both mistakes are reported.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, divEntry: 'simple', divOrdinary: 1000, divQualified: 1500, divUsgo: 2000 },
    expect: { ordinaryDividends: 1000, qualifiedDividends: 1000 },
    warnings: ['qualified-gt-ordinary', 'qualified-gt-ordinary-holding', 'usgo-gt-ordinary']
  },
  {
    id: 87, name: 'Qualified dividends entered as a percent on a holding', year: 2026, kind: 'federal',
    note: '92% of 5,000 ordinary = 4,600.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, holdings: [{ name: 'Fund A', ordinary: 5000, qualified: '92', qualMode: 'pct' }] },
    expect: { ordinaryDividends: 5000, qualifiedDividends: 4600 }
  },
  {
    id: 88, name: 'Qualified dividends entered as a percent in simple totals', year: 2026, kind: 'federal',
    note: '75% of 40,000 = 30,000.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, divEntry: 'simple', divOrdinary: 40000, divQualified: '75%', divQualMode: 'pct' },
    expect: { ordinaryDividends: 40000, qualifiedDividends: 30000 }
  },
  {
    id: 89, name: 'Qualified percentage over 100 is capped and flagged', year: 2026, kind: 'federal',
    note: 'A dollar figure (4,600) left in percent mode: counted as 100% of 5,000, with an error.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, holdings: [{ name: 'Fund A', ordinary: 5000, qualified: 4600, qualMode: 'pct' }] },
    expect: { qualifiedDividends: 5000 },
    warnings: ['qualified-pct-over-100']
  },
  {
    id: 93, name: 'REIT dividends and foreign tax typed on holdings add into the totals', year: 2026, kind: 'federal',
    note: 'Two funds: 10,000 ordinary / 4,000 qualified; REIT 1,000 + 2,000 = 3,000; foreign tax 200 + 250 = 450. Same return as cases 73 and 76: QBI 600, taxable 77,200, tax 8,288, less 450 credit = 7,838.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000,
      holdings: [{ name: 'Fund A', ordinary: 6000, qualified: 4000, reit: 1000, foreignTax: 200 }, { name: 'Fund B', ordinary: 4000, qualified: 0, reit: '2,000', foreignTax: 250 }] },
    expect: { 'qbi.reitDividends': 3000, 'qbi.deduction': 600, incomeTax: 8288, credits: 450, totalTax: 7838 }
  },
  {
    id: 94, name: 'Per-holding REIT and foreign tax replace the single totals', year: 2026, kind: 'federal',
    note: 'Single boxes 9,999 and 500 are ignored because the rows carry 300 and 100.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, section199aDividends: 9999, foreignTaxPaid: 500,
      holdings: [{ name: 'Fund A', ordinary: 1000, reit: 300, foreignTax: 100 }] },
    expect: { 'qbi.reitDividends': 300, 'foreignTax.paid': 100 }
  },
  {
    id: 95, name: 'Holdings without REIT or foreign figures keep the single totals', year: 2026, kind: 'federal',
    note: 'Rows have neither column filled, so 300 and 100 from the single boxes count.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, wages: 100000, section199aDividends: 300, foreignTaxPaid: 100,
      holdings: [{ name: 'Fund A', ordinary: 1000 }] },
    expect: { 'qbi.reitDividends': 300, 'foreignTax.paid': 100 }
  },
  {
    id: 96, name: 'REIT dividends larger than the holding ordinary dividends are flagged', year: 2026, kind: 'federal',
    note: 'Box 5 is part of box 1a: 2,000 against 1,000 ordinary is an entry error.',
    input: { filingStatus: 'mfj', birthYear: 1980, spouseBirthYear: 1980, holdings: [{ name: 'Fund A', ordinary: 1000, reit: 2000 }] },
    expect: { ordinaryDividends: 1000 },
    warnings: ['reit-gt-ordinary']
  }
);
