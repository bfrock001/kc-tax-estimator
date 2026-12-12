// Tax year 2027 constants: SCAFFOLD. Partially verified. Every null is a number nobody has
// confirmed yet; the app shows it as missing rather than guessing. See README.md.
(globalThis.TAX_YEARS = globalThis.TAX_YEARS || {})["2027"] =
{
  "year": 2027,
  "status": "scaffold",
  "statusNote": "Mostly filled from primary sources on 2026-12-11. Still open: the 2027 medical mileage rate and the April-June 2027 federal underpayment rate (not announced), the Missouri income tax chart (derived from the 2027 withholding formula until published) and the Missouri 65-and-older amount (assumed to mirror federal).",
  "federal": {
    "ordinaryBrackets": {
      "source": "IRS Rev. Proc. 2026-35 (IR-2026-133); cross-checked against published 2027 tables",
      "asOf": "2026-11-05",
      "verified": true,
      "single": [[0, 0.10], [12800, 0.12], [52025, 0.22], [109125, 0.24], [208325, 0.32], [264550, 0.35], [661375, 0.37]],
      "mfj": [[0, 0.10], [25600, 0.12], [104050, 0.22], [218250, 0.24], [416650, 0.32], [529100, 0.35], [793650, 0.37]]
    },
    "capitalGainsBrackets": {
      "source": "IRS Rev. Proc. 2026-35; cross-checked against published 2027 tables",
      "asOf": "2026-11-05",
      "verified": true,
      "single": [[0, 0], [51050, 0.15], [563200, 0.20]],
      "mfj": [[0, 0], [102100, 0.15], [633600, 0.20]]
    },
    "taxTable": {
      "source": "Form 1040 Instructions, Tax Table (band structure)",
      "asOf": "2025-12-31",
      "verified": false,
      "maxIncome": 100000,
      "zeroBelow": 0,
      "inclusiveUpper": false,
      "midpointOffset": 0,
      "bands": [[0, 5], [5, 10], [25, 25], [3000, 50]]
    },
    "standardDeduction": {
      "source": "IRS Rev. Proc. 2026-35",
      "asOf": "2026-11-05",
      "verified": true,
      "single": 16600,
      "mfj": 33200
    },
    "age65Additional": {
      "source": "IRS Rev. Proc. 2026-35 section 3.15(3)",
      "asOf": "2026-11-05",
      "verified": true,
      "note": "Per person. $2,100 if unmarried and not a surviving spouse, $1,700 otherwise.",
      "single": 2100,
      "mfj": 1700
    },
    "seniorDeduction": {
      "source": "P.L. 119-21 (OBBBA) §70103 (statutory, not indexed)",
      "asOf": "2025-07-04",
      "verified": true,
      "amountPerPerson": 6000,
      "qualifyingAge": 65,
      "phaseOutRate": 0.06,
      "phaseOutStart": { "single": 75000, "mfj": 150000 }
    },
    "saltCap": {
      "source": "P.L. 119-21 (OBBBA) §70120: cap and threshold rise 1% a year 2026-2029",
      "asOf": "2025-07-04",
      "verified": false,
      "note": "Computed from the statute (2026 x 1.01). Confirm against Rev. Proc. 2026-35.",
      "cap": { "single": 40804, "mfj": 40804 },
      "phaseOutStart": { "single": 510050, "mfj": 510050 },
      "phaseOutRate": 0.30,
      "floor": { "single": 10000, "mfj": 10000 }
    },
    "charitable": {
      "source": "P.L. 119-21 (OBBBA) §§70424-70425 (statutory, not indexed)",
      "asOf": "2025-07-04",
      "verified": true,
      "itemizerFloorPct": 0.005,
      "nonItemizer": { "single": 1000, "mfj": 2000 },
      "agiLimitCashPct": 0.60,
      "agiLimitNonCashPct": 0.50,
      "nonCashWarn8283": 500,
      "nonCashWarnAppraisal": 5000
    },
    "medical": {
      "source": "IRC §213; Rev. Proc. 2026-35 section 3.29 (LTC); 2027 mileage notice",
      "asOf": "2026-11-05",
      "verified": false,
      "note": "LTC caps are from Rev. Proc. 2026-35. The 2027 medical mileage rate is not announced yet (the IRS normally publishes it in December); leave it blank until it is.",
      "floorPct": 0.075,
      "mileageRates": [["Jan 1 - Dec 31", null]],
      "ltcAgeCaps": [[40, 500], [50, 945], [60, 1890], [70, 5030], [200, 6290]]
    },
    "niit": {
      "source": "IRC §1411",
      "asOf": "2013-01-01",
      "verified": true,
      "rate": 0.038,
      "threshold": { "single": 200000, "mfj": 250000 }
    },
    "qbi": {
      "source": "IRC §199A; Instructions for Form 8995 (2025)",
      "asOf": "2026-12-11",
      "verified": true,
      "note": "Only the deduction on qualified REIT dividends (1099-DIV box 5) is modeled. Business income, PTP income and loss carryforwards are not. The W-2 wage and property limits and the specified-service phase-out apply to business income, not to REIT dividends. The deduction is capped at this rate times taxable income before the deduction, minus net capital gain increased by qualified dividends.",
      "rate": 0.2
    },
    "foreignTaxCredit": {
      "source": "IRC §901 and §904(j); Instructions for Form 1116 (2025); IRS Publication 514",
      "asOf": "2026-12-11",
      "verified": true,
      "note": "Passive foreign taxes reported on 1099-DIV or 1099-INT. At or below the direct limit the credit goes on Schedule 3 line 1 with no Form 1116 and no income limit. Above it Form 1116 is required; the engine then applies the simple limit (tax times foreign-source income over taxable income) and leaves out the qualified-dividend rate adjustment, which rarely changes the result.",
      "directLimit": { "single": 300, "mfj": 600 }
    },
    "socialSecurity": {
      "source": "IRC §86",
      "asOf": "1993-08-10",
      "verified": true,
      "base1": { "single": 25000, "mfj": 32000 },
      "base2": { "single": 34000, "mfj": 44000 },
      "tier1Rate": 0.5,
      "tier2Rate": 0.85
    },
    "hsa": {
      "source": "IRS Rev. Proc. 2026 HSA limits (per project spec, Rev. Proc. 2026-35 summary)",
      "asOf": "2026-11-05",
      "verified": false,
      "note": "Confirm against the 2027 HSA revenue procedure.",
      "limit": { "self": 4500, "family": 9000 },
      "catchUp": 1000,
      "catchUpAge": 55
    },
    "capitalLoss": {
      "source": "IRC §1211(b)",
      "asOf": "1978-01-01",
      "verified": true,
      "annualLimit": { "single": 3000, "mfj": 3000 }
    },
    "estimatedTax": {
      "source": "IRC §6654; IRS quarterly interest rates",
      "asOf": "2026-12-11",
      "verified": false,
      "note": "The April-June 2027 rate is not announced yet. Underpayment rates for 2027 quarters are announced one quarter ahead. Jan 15, 2028 is a Saturday and Jan 17 is a holiday, so the 4th installment is due Jan 18.",
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00,
      "safeHarborPriorHighPct": 1.10,
      "highIncomeAgi": { "single": 150000, "mfj": 150000 },
      "minimumUnderpayment": 1000,
      "periodEndMonths": [3, 5, 8, 12],
      "annualizationFactors": [4, 2.4, 1.5, 1],
      "annualizedPcts": [0.225, 0.45, 0.675, 0.90],
      "dueDates": ["2027-04-15", "2027-06-15", "2027-09-15", "2028-01-18"],
      "penaltyEndDate": "2028-04-17",
      "underpaymentRates": [["2027-01-01", 0.08], ["2027-04-01", null]]
    },
    "formLines": {
      "source": "Form 1040 (2025 revision) line numbering",
      "asOf": "2025-12-31",
      "verified": false,
      "wages": "1040 line 1z",
      "taxExemptInterest": "1040 line 2a",
      "taxableInterest": "1040 line 2b",
      "qualifiedDividends": "1040 line 3a",
      "ordinaryDividends": "1040 line 3b",
      "iraGross": "1040 line 4a",
      "iraTaxable": "1040 line 4b",
      "pensionTaxable": "1040 line 5b",
      "ssGross": "1040 line 6a",
      "ssTaxable": "1040 line 6b",
      "capitalGain": "1040 line 7",
      "otherIncome": "1040 line 8 (Schedule 1)",
      "totalIncome": "1040 line 9",
      "adjustments": "1040 line 10 (Schedule 1)",
      "agi": "1040 line 11",
      "deduction": "1040 line 12",
      "seniorDeduction": "1040 line 13b (Schedule 1-A)",
      "nonItemizerCharity": "1040 line 12 (non-itemizer charitable)",
      "totalDeductions": "1040 line 14",
      "qbiDeduction": "1040 line 13a (Form 8995)",
      "foreignTaxCredit": "Schedule 3 line 1 (Form 1116)",
      "taxAfterCredits": "1040 line 22",
      "taxableIncome": "1040 line 15",
      "incomeTax": "1040 line 16",
      "niit": "Schedule 2 line 12 (Form 8960)",
      "totalTax": "1040 line 24",
      "withholding": "1040 line 25d",
      "estimatedPayments": "1040 line 26",
      "balance": "1040 line 37 / 34"
    }
  },
  "kansas": {
    "brackets": {
      "source": "KDOR 2027 K-40ES (Rev. 7-29-26) Tax Computation Schedules; K.S.A. 79-32,110",
      "asOf": "2026-07-29",
      "verified": true,
      "single": [[0, 0.052], [23000, 0.0558]],
      "mfj": [[0, 0.052], [46000, 0.0558]]
    },
    "taxTable": {
      "source": "KDOR Kansas Tax Table (band structure)",
      "asOf": "2026-07-10",
      "verified": false,
      "maxIncome": 100000,
      "zeroBelow": 25,
      "inclusiveUpper": true,
      "midpointOffset": 0.5,
      "bands": [[25, 25], [50, 50]]
    },
    "standardDeduction": { "source": "KDOR 2027 K-40ES (Rev. 7-29-26) Standard Deduction Chart; K.S.A. 79-32,119(c)(2) (fixed amounts for tax year 2024 and after)", "asOf": "2026-07-29", "verified": true, "single": 3605, "mfj": 8240 },
    "age65Additional": { "source": "K.S.A. 79-32,119(b) (fixed amounts for tax year 1998 and after)", "asOf": "2026-12-11", "verified": true, "single": 850, "mfj": 700 },
    "exemptions": { "source": "K.S.A. 79-32,121(a) (fixed amounts for tax year 2025 and after)", "asOf": "2026-12-11", "verified": true, "single": 9160, "mfj": 18320, "perDependent": 2320 },
    "firstTimeHomeBuyer": {
      "source": "KDOR Schedule FHBS instructions (Rev. 5-2-25); K.S.A. 58-4901 et seq.",
      "asOf": "2025-05-02",
      "verified": false,
      "note": "Contributions to a first-time home buyer savings account are a Kansas Schedule S subtraction, up to the annual limit per account. Lifetime contributions are capped (and the account balance at $50,000); the tool does not track prior years. Statutory amounts, not indexed; assumed unchanged for 2027 until the 2027 Schedule FHBS is checked.",
      "annualLimit": { "single": 3000, "mfj": 6000 },
      "lifetimeLimit": { "single": 24000, "mfj": 48000 }
    },
    "itemized": {
      "source": "KDOR 2026 Kansas Schedule A instructions (carried; confirm for 2027)",
      "asOf": "2026-07-10",
      "verified": false,
      "medicalFloorPct": 0.075,
      "charitableFloorPct": 0
    },
    "scheduleSLabels": {
      "source": "KDOR 2026 Schedule S (carried; confirm for 2027)",
      "asOf": "2026-07-10",
      "verified": false,
      "muniAddback": "Schedule S - State and municipal bond interest (non-Kansas)",
      "otherAdditions": "Schedule S - Other additions",
      "socialSecurity": "Schedule S - Social Security benefits",
      "usgo": "Schedule S - Interest on U.S. Government obligations",
      "otherSubtractions": "Schedule S - Other subtractions"
    },
    "modifications": {
      "source": "K.S.A. 79-32,117 (carried; confirm for 2027)",
      "asOf": "2026-07-10",
      "verified": false,
      "socialSecuritySubtractPct": 1
    },
    "otherStateCredit": {
      "source": "KDOR Income Tax Booklet, K-40 line 13",
      "asOf": "2026-07-10",
      "verified": false,
      "includesLocalTax": true
    },
    "estimatedTax": {
      "source": "KDOR 2027 K-40ES (Rev. 7-29-26); KDOR Penalty and Interest page (8 percent for 2027)",
      "asOf": "2026-12-11",
      "verified": false,
      "note": "The 2027 rate and due dates are confirmed. The annualization factors are carried from the 2026 K-210 because the 2027 K-210 is not published yet.",
      "threshold": 500,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00,
      "annualizationFactors": [4, 2.4, 1.5, 1],
      "annualizedPcts": [0.225, 0.45, 0.675, 0.90],
      "dueDates": ["2027-04-15", "2027-06-15", "2027-09-15", "2028-01-18"],
      "penaltyEndDate": "2028-04-17",
      "penaltyRates": [["2027-01-01", 0.08]]
    }
  },
  "missouri": {
    "brackets": {
      "source": "Missouri DOR 2027 Withholding Tax Formula (rev. 11/30/2026), annual percentage table; RSMo 143.011",
      "asOf": "2026-11-30",
      "verified": false,
      "note": "Thresholds and rates are from the DOR 2027 withholding formula. The cumulative tax at each step is computed here the same way the 2026 chart rounds it; replace with the DOR 2027 income tax chart when it is published.",
      "chart": [[0, 0, 0], [1392, 0.02, 0], [2784, 0.025, 28], [4176, 0.03, 63], [5568, 0.035, 104], [6960, 0.04, 153], [8352, 0.045, 209], [9744, 0.047, 271]]
    },
    "standardDeduction": { "source": "Missouri DOR 2027 Withholding Tax Formula (rev. 11/30/2026), annual standard deduction; mirrors the federal amount", "asOf": "2026-11-30", "verified": true, "single": 16600, "mfj": 33200 },
    "age65Additional": { "source": "Mirrors the federal additional standard deduction (IRS Rev. Proc. 2026-35 section 3.15(3)); Missouri 2027 year-changes page not yet published", "asOf": "2026-12-11", "verified": false, "single": 2100, "mfj": 1700 },
    "federalTaxDeduction": {
      "source": "RSMo 143.171 (not indexed; confirm still in effect)",
      "asOf": "2025-12-31",
      "verified": false,
      "tiers": [[0, 0.35], [25001, 0.25], [50001, 0.15], [100001, 0.05], [125001, 0]],
      "cap": { "single": 5000, "mfj": 10000 }
    },
    "modifications": {
      "source": "Missouri DOR MO-A (carried; confirm for 2027)",
      "asOf": "2025-12-31",
      "verified": false,
      "socialSecuritySubtractPct": 1,
      "capitalGainSubtractPct": 1
    },
    "nonresident": {
      "source": "Missouri DOR Form MO-NRI",
      "asOf": "2025-12-31",
      "verified": false,
      "filingThreshold": 600
    },
    "estimatedTax": {
      "source": "Missouri DOR MO-1040ES",
      "asOf": null,
      "verified": false,
      "threshold": 100,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00
    }
  },
  "kcmo": {
    "rate": {
      "source": "Kansas City, Missouri Code §68-381; RD-109 / RD-109NR",
      "asOf": "2026-12-10",
      "verified": false,
      "rate": 0.01,
      "standardWorkYear": 260
    }
  },
  "irmaa": {
    "source": "CMS fact sheet, 2027 Medicare Parts A & B Premiums and Deductibles (Nov 17, 2026)",
    "asOf": "2026-11-17",
    "verified": true,
    "note": "Premiums for calendar 2027, set by 2025 MAGI.",
    "premiumYear": 2027,
    "lookbackYears": 2,
    "tiers": [[0, 0, 209.40, 0], [112000, 224000, 293.10, 15.40], [141000, 282000, 418.80, 39.70], [177000, 354000, 544.40, 64.00], [212000, 424000, 670.00, 88.30], [500000, 750000, 711.80, 96.40]]
  }
}
;
