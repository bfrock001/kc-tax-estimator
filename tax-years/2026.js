// Tax year 2026 constants. This file is JSON wrapped in one line of JavaScript so the app
// works when index.html is opened straight from disk (browsers block loading .json files there).
// Edit numbers between the braces only, or edit them in the app's Tax tables tab and use
// "Export year config". See README.md, "Updating for a new year".
(globalThis.TAX_YEARS = globalThis.TAX_YEARS || {})["2026"] =
{
  "year": 2026,
  "status": "unreconciled",
  "statusNote": "Constants sourced from primary documents. Not yet reconciled against a filed return (see README, reconciliation gate).",
  "federal": {
    "ordinaryBrackets": {
      "source": "IRS Rev. Proc. 2025-32 §4.01 (IR-2025-103)",
      "asOf": "2025-10-09",
      "verified": true,
      "single": [[0, 0.10], [12400, 0.12], [50400, 0.22], [105700, 0.24], [201775, 0.32], [256225, 0.35], [640600, 0.37]],
      "mfj": [[0, 0.10], [24800, 0.12], [100800, 0.22], [211400, 0.24], [403550, 0.32], [512450, 0.35], [768700, 0.37]]
    },
    "capitalGainsBrackets": {
      "source": "IRS Rev. Proc. 2025-32 §4.03",
      "asOf": "2025-10-09",
      "verified": true,
      "single": [[0, 0], [49450, 0.15], [545500, 0.20]],
      "mfj": [[0, 0], [98900, 0.15], [613700, 0.20]]
    },
    "taxTable": {
      "source": "Form 1040 Instructions, Tax Table (band structure)",
      "asOf": "2025-12-31",
      "verified": false,
      "note": "Band structure carried from prior-year Tax Table. Confirm against the 2026 Form 1040 instructions when published (January 2027). Used only for Results; the planner chart always uses exact rates.",
      "maxIncome": 100000,
      "zeroBelow": 0,
      "inclusiveUpper": false,
      "midpointOffset": 0,
      "bands": [[0, 5], [5, 10], [25, 25], [3000, 50]]
    },
    "standardDeduction": {
      "source": "IRS Rev. Proc. 2025-32 §4.14 (as amended by P.L. 119-21, OBBBA)",
      "asOf": "2025-10-09",
      "verified": true,
      "single": 16100,
      "mfj": 32200
    },
    "age65Additional": {
      "source": "IRS Rev. Proc. 2025-32 §4.14; Missouri DOR 2026 year changes (mirror)",
      "asOf": "2025-10-09",
      "verified": true,
      "note": "Per qualifying person age 65 or older at year end. Blindness add-on not modeled.",
      "single": 2050,
      "mfj": 1650
    },
    "seniorDeduction": {
      "source": "P.L. 119-21 (OBBBA) §70103; IRC §151(d)(5); Schedule 1-A",
      "asOf": "2025-07-04",
      "verified": true,
      "note": "Statutory, not inflation-indexed, tax years 2025-2028. Reduced per person by the phase-out rate times MAGI above the start.",
      "amountPerPerson": 6000,
      "qualifyingAge": 65,
      "phaseOutRate": 0.06,
      "phaseOutStart": { "single": 75000, "mfj": 150000 }
    },
    "saltCap": {
      "source": "P.L. 119-21 (OBBBA) §70120; IRC §164(b)(7)",
      "asOf": "2025-07-04",
      "verified": true,
      "note": "Cap reduced by 30% of MAGI above the phase-out start, but never below the floor.",
      "cap": { "single": 40400, "mfj": 40400 },
      "phaseOutStart": { "single": 505000, "mfj": 505000 },
      "phaseOutRate": 0.30,
      "floor": { "single": 10000, "mfj": 10000 }
    },
    "charitable": {
      "source": "P.L. 119-21 (OBBBA) §§70424-70425; IRC §170(b)(1), §170(p)",
      "asOf": "2025-07-04",
      "verified": true,
      "note": "Non-itemizer deduction is cash gifts to qualifying public charities only. Whether the 0.5% floor touches it is unconfirmed; the floor is applied to itemizers only.",
      "itemizerFloorPct": 0.005,
      "nonItemizer": { "single": 1000, "mfj": 2000 },
      "agiLimitCashPct": 0.60,
      "agiLimitNonCashPct": 0.50,
      "nonCashWarn8283": 500,
      "nonCashWarnAppraisal": 5000
    },
    "medical": {
      "source": "IRC §213; IRS Rev. Proc. 2025-32 §4.27 (LTC caps); IRS Notice 2026-10 and Announcement 2026-11 (mileage)",
      "asOf": "2026-07-13",
      "verified": true,
      "note": "Medical mileage changed mid-year: 20.5 cents Jan-Jun, 23.5 cents Jul-Dec. LTC caps are per insured person by age at year end ([max age, cap]).",
      "floorPct": 0.075,
      "mileageRates": [["Jan 1 - Jun 30", 0.205], ["Jul 1 - Dec 31", 0.235]],
      "ltcAgeCaps": [[40, 500], [50, 930], [60, 1860], [70, 4960], [200, 6200]]
    },
    "niit": {
      "source": "IRC §1411 (statutory, not indexed)",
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
      "source": "IRC §86 (statutory, not indexed); Form 1040 instructions, Social Security Benefits Worksheet",
      "asOf": "1993-08-10",
      "verified": true,
      "base1": { "single": 25000, "mfj": 32000 },
      "base2": { "single": 34000, "mfj": 44000 },
      "tier1Rate": 0.5,
      "tier2Rate": 0.85
    },
    "hsa": {
      "source": "IRS Rev. Proc. 2025-19",
      "asOf": "2025-05-01",
      "verified": true,
      "note": "Catch-up is statutory. No contributions once enrolled in Medicare; prorate months.",
      "limit": { "self": 4400, "family": 8750 },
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
      "source": "IRC §6654; Form 2210 and Schedule AI instructions; IRS quarterly interest rates (IR-2025-112, Rev. Rul. 2026-5, IR-2026-98, IR-2026 Q1 2027 release)",
      "asOf": "2026-11-20",
      "verified": true,
      "note": "The April 1-15, 2027 rate is not announced yet; the engine uses the Q1 2027 rate for those days and says so.",
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00,
      "safeHarborPriorHighPct": 1.10,
      "highIncomeAgi": { "single": 150000, "mfj": 150000 },
      "minimumUnderpayment": 1000,
      "periodEndMonths": [3, 5, 8, 12],
      "annualizationFactors": [4, 2.4, 1.5, 1],
      "annualizedPcts": [0.225, 0.45, 0.675, 0.90],
      "dueDates": ["2026-04-15", "2026-06-15", "2026-09-15", "2027-01-15"],
      "penaltyEndDate": "2027-04-15",
      "underpaymentRates": [["2026-01-01", 0.07], ["2026-04-01", 0.06], ["2026-07-01", 0.07], ["2026-10-01", 0.07], ["2027-01-01", 0.08]]
    },
    "formLines": {
      "source": "Form 1040 (2025 revision) line numbering",
      "asOf": "2025-12-31",
      "verified": false,
      "note": "Line labels only; they do not affect any number. Confirm against the 2026 Form 1040 when released.",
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
      "source": "K.S.A. 79-32,110 (SB 1, 2024 special session); KDOR 2026 Income Tax Booklet",
      "asOf": "2026-07-10",
      "verified": true,
      "note": "Head of household and married filing separately use the single thresholds (not modeled).",
      "single": [[0, 0.052], [23000, 0.0558]],
      "mfj": [[0, 0.052], [46000, 0.0558]]
    },
    "taxTable": {
      "source": "KDOR 2026 Income Tax Booklet, Kansas Tax Table (taxable income to $100,000)",
      "asOf": "2026-07-10",
      "verified": true,
      "note": "Rows are 'at least X+1, not over Y'; tax is the rate applied to the row midpoint, rounded.",
      "maxIncome": 100000,
      "zeroBelow": 25,
      "inclusiveUpper": true,
      "midpointOffset": 0.5,
      "bands": [[25, 25], [50, 50]]
    },
    "standardDeduction": {
      "source": "KDOR 2026 K-40ES Standard Deduction Chart; 2026 Income Tax Booklet",
      "asOf": "2025-08-26",
      "verified": true,
      "single": 3605,
      "mfj": 8240
    },
    "age65Additional": {
      "source": "KDOR 2026 Income Tax Booklet",
      "asOf": "2026-07-10",
      "verified": true,
      "note": "Per qualifying condition (age 65+); blindness not modeled.",
      "single": 850,
      "mfj": 700
    },
    "exemptions": {
      "source": "K.S.A. 79-32,121 (SB 1, 2024 special session)",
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
      "source": "KDOR 2026 Income Tax Booklet, Kansas Schedule A instructions; K.S.A. 79-32,120",
      "asOf": "2026-07-10",
      "verified": true,
      "note": "Kansas Schedule A: medical over 7.5% of federal AGI, real estate and personal property taxes with no cap and no income taxes, mortgage interest and insurance, and 100% of qualifying charitable gifts (no 0.5% floor). Kansas may itemize even when federal takes the standard deduction.",
      "medicalFloorPct": 0.075,
      "charitableFloorPct": 0
    },
    "scheduleSLabels": {
      "source": "KDOR 2026 Schedule S instructions",
      "asOf": "2026-07-10",
      "verified": true,
      "note": "KDOR renumbers these lines between years. Labels only; they never drive a number.",
      "muniAddback": "Schedule S line A1 - State and municipal bond interest (non-Kansas)",
      "otherAdditions": "Schedule S line A8 - Other additions",
      "socialSecurity": "Schedule S line A10 - Social Security benefits",
      "usgo": "Schedule S line A12 - Interest on U.S. Government obligations",
      "otherSubtractions": "Schedule S line A25 - Other subtractions"
    },
    "modifications": {
      "source": "KDOR 2026 Schedule S instructions, line A10; K.S.A. 79-32,117 (SB 1, 2024)",
      "asOf": "2026-07-10",
      "verified": true,
      "note": "1 = Social Security included in federal AGI is subtracted in full, at every income level.",
      "socialSecuritySubtractPct": 1
    },
    "otherStateCredit": {
      "source": "KDOR 2026 Income Tax Booklet, K-40 line 13 and Worksheet for Residents: 'The amount of income tax paid to another state includes tax paid to that state and to any local political subdivision.'",
      "asOf": "2026-07-10",
      "verified": true,
      "includesLocalTax": true
    },
    "estimatedTax": {
      "source": "KDOR 2026 Schedule K-210 and K-40ES",
      "asOf": "2026-07-10",
      "verified": true,
      "threshold": 500,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00,
      "annualizationFactors": [4, 2.4, 1.5, 1],
      "annualizedPcts": [0.225, 0.45, 0.675, 0.90],
      "dueDates": ["2026-04-15", "2026-06-15", "2026-09-15", "2027-01-15"],
      "penaltyEndDate": "2027-04-15",
      "penaltyRates": [["2026-01-01", 0.08], ["2027-01-01", 0.08]]
    }
  },
  "missouri": {
    "brackets": {
      "source": "Missouri DOR, 2026 Individual Income Tax Year Changes (indexed tax chart); RSMo 143.011 (SB 190, 2023)",
      "asOf": "2026-12-10",
      "verified": true,
      "note": "Missouri uses the SAME thresholds for every filing status. Rows are [over, rate, base tax]; base amounts are DOR's rounded figures.",
      "chart": [[0, 0, 0], [1348, 0.02, 0], [2696, 0.025, 27], [4044, 0.03, 61], [5392, 0.035, 101], [6740, 0.04, 148], [8088, 0.045, 202], [9436, 0.047, 263]]
    },
    "standardDeduction": {
      "source": "Missouri DOR, 2026 Individual Income Tax Year Changes",
      "asOf": "2026-12-10",
      "verified": true,
      "single": 16100,
      "mfj": 32200
    },
    "age65Additional": {
      "source": "Missouri DOR, 2026 Individual Income Tax Year Changes",
      "asOf": "2026-12-10",
      "verified": true,
      "single": 2050,
      "mfj": 1650
    },
    "federalTaxDeduction": {
      "source": "RSMo 143.171.2 (effective 7-1-2021); MO-1040 2025 instructions and form, lines 12-13",
      "asOf": "2026-12-11",
      "verified": true,
      "note": "Rows are [Missouri AGI at least, percent]. Not indexed. Capped per return. The statute words the test as Missouri gross income; the MO-1040 and MO-1040A instructions apply it to Missouri adjusted gross income (line 6), which is what the engine uses. The 2026 MO-1040 is not published yet.",
      "tiers": [[0, 0.35], [25001, 0.25], [50001, 0.15], [100001, 0.05], [125001, 0]],
      "cap": { "single": 5000, "mfj": 10000 }
    },
    "modifications": {
      "source": "Missouri DOR MO-A 2025 instructions (Social Security exemption; line 18 capital gain subtraction, HB 594 2025)",
      "asOf": "2025-12-31",
      "verified": true,
      "note": "Line numbers deliberately not stored. 1 = subtract 100%.",
      "socialSecuritySubtractPct": 1,
      "capitalGainSubtractPct": 1
    },
    "nonresident": {
      "source": "Missouri DOR Form MO-NRI 2025; DOR nonresident filing requirements page",
      "asOf": "2026-12-11",
      "verified": true,
      "note": "Must file if Missouri-source income exceeds the threshold (MO-NRI says more than $600; the DOR filing page says a nonresident with less than $600 need not file, so exactly $600 is the one ambiguous case). Income percentage rounds to a whole percent.",
      "filingThreshold": 600
    },
    "estimatedTax": {
      "source": "Missouri DOR 2026 Form MO-1040ES (Revised 12-2025); Section 143.521, RSMo",
      "asOf": "2026-12-11",
      "verified": true,
      "note": "Display only. A declaration is required when Missouri estimated tax is expected to be $100 or more. No addition to tax if each installment is paid on time and the payments equal the prior year's tax or 90% of the current year's.",
      "threshold": 100,
      "safeHarborCurrentPct": 0.90,
      "safeHarborPriorPct": 1.00
    }
  },
  "kcmo": {
    "rate": {
      "source": "Kansas City, Missouri Code §68-381; Revenue Division RD-109 / RD-109NR (current forms on kcmo.gov)",
      "asOf": "2026-12-11",
      "verified": true,
      "note": "Rate (RD-109 line 5, 1%), the 260-day standard work year and the RD-109NR lines 1-5 were read from the city's current forms. The city's forms and FAQ do not mention remote work by name; the treatment of days worked from home outside the city rests on the filer's own reading and should be confirmed with the Revenue Division before filing.",
      "rate": 0.01,
      "standardWorkYear": 260
    }
  },
  "irmaa": {
    "source": "CMS fact sheet, 2026 Medicare Parts A & B Premiums and Deductibles (Part B and Part D IRMAA)",
    "asOf": "2025-11-14",
    "verified": true,
    "note": "Premiums for calendar 2026, set by 2024 MAGI. Rows are [MAGI over (single), MAGI over (joint), Part B total monthly, Part D surcharge monthly]. The last row applies at or above its threshold.",
    "premiumYear": 2026,
    "lookbackYears": 2,
    "tiers": [[0, 0, 202.90, 0], [109000, 218000, 284.10, 14.50], [137000, 274000, 405.80, 37.50], [171000, 342000, 527.50, 60.40], [205000, 410000, 649.20, 83.30], [500000, 750000, 689.90, 91.00]]
  }
}
;
