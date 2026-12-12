// Tax year 2025 constants: VALIDATION ONLY. Used to reconcile the engine against a filed 2025
// return before any planning year is trusted. Not a planning year.
// JSON wrapped in one line of JavaScript so it loads from disk. See README.md.
(globalThis.TAX_YEARS = globalThis.TAX_YEARS || {})["2025"] =
{
  "year": 2025,
  "status": "verified",
  "statusNote": "Reconciled 2026-12-11 against a filed 2025 married-filing-jointly federal return (as amended) and Kansas K-40, and a filed single-filer federal return and K-40, to the dollar on AGI, itemized deductions, tax, net investment income tax, Form 8606, HSA and Kansas tax. The only differences were the dividend QBI deduction, the foreign tax credit and the 2025 energy credit. The first two are now modeled (the REIT-dividend deduction and the Form 1116 credit were checked line by line against the filed Form 8995 and Form 1116); the energy credit is still not modeled. Not exercised by either return and still marked unverified: medical expense limits, Kansas and Missouri estimated-tax penalty rules, the Missouri and Kansas City earnings tax paths, and form line labels.",
  "federal": {
    "ordinaryBrackets": {
      "source": "IRS Rev. Proc. 2024-40 §3.01; Tax Foundation and BPC 2025 tables",
      "asOf": "2024-10-22",
      "verified": true,
      "note": "10%-24% bands exercised by both filed returns (tax matched to the dollar). 32%/35%/37% thresholds equal Rev. Proc. 2024-40 section 3.01 but no filed return reached them.",
      "single": [[0, 0.10], [11925, 0.12], [48475, 0.22], [103350, 0.24], [197300, 0.32], [250525, 0.35], [626350, 0.37]],
      "mfj": [[0, 0.10], [23850, 0.12], [96950, 0.22], [206700, 0.24], [394600, 0.32], [501050, 0.35], [751600, 0.37]]
    },
    "capitalGainsBrackets": {
      "source": "IRS Rev. Proc. 2024-40; Tax Foundation 2025 table",
      "asOf": "2024-10-22",
      "verified": true,
      "single": [[0, 0], [48350, 0.15], [533400, 0.20]],
      "mfj": [[0, 0], [96700, 0.15], [600050, 0.20]]
    },
    "taxTable": {
      "source": "Form 1040 (2025) Instructions, Tax Table (band structure)",
      "asOf": "2025-12-31",
      "verified": true,
      "note": "Single-filer table lookup matched a filed return to the dollar.",
      "maxIncome": 100000,
      "zeroBelow": 0,
      "inclusiveUpper": false,
      "midpointOffset": 0,
      "bands": [[0, 5], [5, 10], [25, 25], [3000, 50]]
    },
    "standardDeduction": {
      "source": "P.L. 119-21 (OBBBA) §70102; Tax Policy Center",
      "asOf": "2025-07-04",
      "verified": true,
      "single": 15750,
      "mfj": 31500
    },
    "age65Additional": {
      "source": "IRS Rev. Proc. 2024-40; Tax Foundation 2025",
      "asOf": "2024-10-22",
      "verified": true,
      "single": 2000,
      "mfj": 1600
    },
    "seniorDeduction": {
      "source": "P.L. 119-21 (OBBBA) §70103",
      "asOf": "2025-07-04",
      "verified": true,
      "amountPerPerson": 6000,
      "qualifyingAge": 65,
      "phaseOutRate": 0.06,
      "phaseOutStart": { "single": 75000, "mfj": 150000 }
    },
    "saltCap": {
      "source": "P.L. 119-21 (OBBBA) §70120",
      "asOf": "2025-07-04",
      "verified": true,
      "cap": { "single": 40000, "mfj": 40000 },
      "phaseOutStart": { "single": 500000, "mfj": 500000 },
      "phaseOutRate": 0.30,
      "floor": { "single": 10000, "mfj": 10000 }
    },
    "charitable": {
      "source": "IRC §170 (2025: no 0.5% floor, no non-itemizer deduction yet)",
      "asOf": "2025-07-04",
      "verified": true,
      "note": "Zero here means the rule did not exist in 2025.",
      "itemizerFloorPct": 0,
      "nonItemizer": { "single": 0, "mfj": 0 },
      "agiLimitCashPct": 0.60,
      "agiLimitNonCashPct": 0.50,
      "nonCashWarn8283": 500,
      "nonCashWarnAppraisal": 5000
    },
    "medical": {
      "source": "IRC §213; Rev. Proc. 2024-40 (LTC); IRS Notice 2025-5 (mileage)",
      "asOf": "2024-12-19",
      "verified": false,
      "note": "LTC caps through age 70 confirmed; over-70 cap and mileage rate entered from the cited notices; confirm.",
      "floorPct": 0.075,
      "mileageRates": [["Jan 1 - Dec 31", 0.21]],
      "ltcAgeCaps": [[40, 480], [50, 900], [60, 1800], [70, 4810], [200, 6020]]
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
      "source": "IRS Rev. Proc. 2024-25",
      "asOf": "2024-05-09",
      "verified": true,
      "note": "Self-only limit plus the age-55 catch-up matched Form 8889 line 8 on two filed returns; the family limit is from Rev. Proc. 2024-25 and was not exercised.",
      "limit": { "self": 4300, "family": 8550 },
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
      "source": "IRC §6654; IRS quarterly interest rates page",
      "asOf": "2026-02-17",
      "verified": true,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00,
      "safeHarborPriorHighPct": 1.10,
      "highIncomeAgi": { "single": 150000, "mfj": 150000 },
      "minimumUnderpayment": 1000,
      "periodEndMonths": [3, 5, 8, 12],
      "annualizationFactors": [4, 2.4, 1.5, 1],
      "annualizedPcts": [0.225, 0.45, 0.675, 0.90],
      "dueDates": ["2025-04-15", "2025-06-16", "2025-09-15", "2026-01-15"],
      "penaltyEndDate": "2026-04-15",
      "underpaymentRates": [["2025-01-01", 0.07], ["2025-04-01", 0.07], ["2025-07-01", 0.07], ["2025-10-01", 0.07], ["2026-01-01", 0.07], ["2026-04-01", 0.06]]
    },
    "formLines": {
      "source": "Form 1040 (2025) line numbering",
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
      "source": "K.S.A. 79-32,110 (SB 1, 2024 special session)",
      "asOf": "2024-06-18",
      "verified": true,
      "single": [[0, 0.052], [23000, 0.0558]],
      "mfj": [[0, 0.052], [46000, 0.0558]]
    },
    "taxTable": {
      "source": "KDOR 2025 Kansas Tax Table",
      "asOf": "2025-12-31",
      "verified": true,
      "maxIncome": 100000,
      "zeroBelow": 25,
      "inclusiveUpper": true,
      "midpointOffset": 0.5,
      "bands": [[25, 25], [50, 50]]
    },
    "standardDeduction": {
      "source": "KDOR 2025 Income Tax Booklet",
      "asOf": "2025-12-31",
      "verified": true,
      "single": 3605,
      "mfj": 8240
    },
    "age65Additional": {
      "source": "KDOR 2025 Income Tax Booklet",
      "asOf": "2025-12-31",
      "verified": true,
      "single": 850,
      "mfj": 700
    },
    "exemptions": {
      "source": "K.S.A. 79-32,121",
      "asOf": "2024-06-18",
      "verified": true,
      "single": 9160,
      "mfj": 18320,
      "perDependent": 2320
    },
    "firstTimeHomeBuyer": {
      "source": "KDOR Schedule FHBS instructions (Rev. 5-2-25); K.S.A. 58-4901 et seq.",
      "asOf": "2025-05-02",
      "verified": true,
      "note": "Contributions to a first-time home buyer savings account are a Kansas Schedule S subtraction, up to the annual limit per account. Lifetime contributions are capped (and the account balance at $50,000); the tool does not track prior years.",
      "annualLimit": { "single": 3000, "mfj": 6000 },
      "lifetimeLimit": { "single": 24000, "mfj": 48000 }
    },
    "itemized": {
      "source": "KDOR 2025 Kansas Schedule A instructions",
      "asOf": "2025-12-31",
      "verified": true,
      "medicalFloorPct": 0.075,
      "charitableFloorPct": 0
    },
    "scheduleSLabels": {
      "source": "KDOR 2025 Schedule S",
      "asOf": "2025-12-31",
      "verified": false,
      "note": "Confirm against the 2025 Schedule S as filed.",
      "muniAddback": "Schedule S line A1 - State and municipal bond interest (non-Kansas)",
      "otherAdditions": "Schedule S - Other additions",
      "socialSecurity": "Schedule S line A10 - Social Security benefits",
      "usgo": "Schedule S line A12 - Interest on U.S. Government obligations",
      "otherSubtractions": "Schedule S - Other subtractions"
    },
    "modifications": {
      "source": "KDOR 2025 Schedule S instructions; K.S.A. 79-32,117 (SB 1, 2024)",
      "asOf": "2025-12-31",
      "verified": true,
      "socialSecuritySubtractPct": 1
    },
    "otherStateCredit": {
      "source": "KDOR Income Tax Booklet, K-40 line 13",
      "asOf": "2025-12-31",
      "verified": true,
      "includesLocalTax": true
    },
    "estimatedTax": {
      "source": "KDOR 2025 Schedule K-210",
      "asOf": "2025-09-15",
      "verified": false,
      "note": "2025 K-210 penalty text reads 9% for one segment and 8% for another; confirm which before reconciling.",
      "threshold": 500,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00,
      "annualizationFactors": [4, 2.4, 1.5, 1],
      "annualizedPcts": [0.225, 0.45, 0.675, 0.90],
      "dueDates": ["2025-04-15", "2025-06-16", "2025-09-15", "2026-01-15"],
      "penaltyEndDate": "2026-04-15",
      "penaltyRates": [["2025-01-01", 0.09], ["2026-01-01", 0.08]]
    }
  },
  "missouri": {
    "brackets": {
      "source": "Missouri DOR MO-1040 2025 instructions, Tax Rate Chart",
      "asOf": "2025-12-31",
      "verified": true,
      "note": "Same thresholds for every filing status.",
      "chart": [[0, 0, 0], [1313, 0.02, 0], [2626, 0.025, 26], [3939, 0.03, 59], [5252, 0.035, 98], [6565, 0.04, 144], [7878, 0.045, 197], [9191, 0.047, 256]]
    },
    "standardDeduction": {
      "source": "Missouri DOR MO-1040 2025 instructions",
      "asOf": "2025-12-31",
      "verified": true,
      "single": 15750,
      "mfj": 31500
    },
    "age65Additional": {
      "source": "Missouri DOR MO-1040 2025 instructions, line 14",
      "asOf": "2025-12-31",
      "verified": true,
      "single": 2000,
      "mfj": 1600
    },
    "federalTaxDeduction": {
      "source": "RSMo 143.171; MO-1040 2025 instructions",
      "asOf": "2025-12-31",
      "verified": true,
      "tiers": [[0, 0.35], [25001, 0.25], [50001, 0.15], [100001, 0.05], [125001, 0]],
      "cap": { "single": 5000, "mfj": 10000 }
    },
    "modifications": {
      "source": "Missouri DOR MO-A 2025 instructions",
      "asOf": "2025-12-31",
      "verified": true,
      "socialSecuritySubtractPct": 1,
      "capitalGainSubtractPct": 1
    },
    "nonresident": {
      "source": "Missouri DOR Form MO-NRI 2025",
      "asOf": "2025-12-31",
      "verified": true,
      "filingThreshold": 600
    },
    "estimatedTax": {
      "source": "Missouri DOR MO-1040ES",
      "asOf": "2025-12-31",
      "verified": false,
      "threshold": 100,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00
    }
  },
  "kcmo": {
    "rate": {
      "source": "Kansas City, Missouri Code §68-381; RD-109 / RD-109NR",
      "asOf": "2025-12-31",
      "verified": false,
      "rate": 0.01,
      "standardWorkYear": 260
    }
  },
  "irmaa": {
    "source": "CMS fact sheet, 2025 Medicare Parts A & B Premiums and Deductibles",
    "asOf": "2024-11-08",
    "verified": true,
    "note": "Premiums for calendar 2025, set by 2023 MAGI.",
    "premiumYear": 2025,
    "lookbackYears": 2,
    "tiers": [[0, 0, 185.00, 0], [106000, 212000, 259.00, 13.70], [133000, 266000, 370.00, 35.30], [167000, 334000, 480.90, 57.00], [200000, 400000, 591.90, 78.60], [500000, 750000, 628.90, 85.80]]
  }
}
;
