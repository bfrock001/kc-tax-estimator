/* Hover / focus / tap help for every input: what it is, where to find it, how it affects the
 * return. One table, keyed by input key. Text may contain tokens that read the year config so no
 * tax number is typed here:  {$path} money, {%path} percent, {#path} plain number.
 * A path ending in ".*" uses the current filing status (single / mfj). A value the year config
 * does not have yet shows as "(not yet published)". */
(function (root) {
  'use strict';
  var TA = root.TaxApp = root.TaxApp || {};
  var C = TA.common;

  var H = {
    /* ---------- Setup ---------- */
    year: { what: 'The tax year you are estimating.', where: 'Pick the year of the return you are preparing or planning.', effect: 'Loads that year\'s brackets, deductions and thresholds. Each year keeps its own set of inputs.' },
    profileName: { what: 'A label for this person or scenario.', where: 'Anything you like.', effect: 'Printouts and saved scenarios only. It never changes the tax.' },
    filingStatus: { what: 'Single, or married filing jointly. Other statuses are not supported.', where: 'Your last filed return (1040 filing status).', effect: 'Chooses the tax brackets, standard deduction and the income thresholds for the net investment income tax, SALT cap, Social Security taxation, IRMAA and Kansas exemptions.' },
    birthYear: { what: 'Your year of birth. The tool works out your age at December 31 from it.', where: 'Driver\'s license, passport or any tax return.', effect: 'Age 65 and over adds to the standard deduction and qualifies for the senior deduction (up to {$federal.seniorDeduction.amountPerPerson} per person, phased out at higher income). It also sets the HSA catch-up (age {#federal.hsa.catchUpAge}+), the long-term-care premium cap, the Kansas age-65 addition and when Medicare (IRMAA) starts.' },
    birthMonth: { what: 'Your birth month.', where: 'Driver\'s license, passport or any tax return.', effect: 'Used only to count the months you are on Medicare in the year you turn 65, which sets the IRMAA estimate. It has no effect on income tax.' },
    spouseBirthYear: { what: 'Your spouse\'s year of birth.', where: 'Their driver\'s license, passport or any tax return.', effect: 'Same uses as your own: age-65 deductions, the senior deduction, the long-term-care premium cap and the Medicare start. The HSA catch-up is based on your own age.' },
    spouseBirthMonth: { what: 'Your spouse\'s birth month.', where: 'Their driver\'s license, passport or any tax return.', effect: 'Used only to count their Medicare months for the IRMAA estimate.' },
    residence: { what: 'The state you live in.', where: 'Your address.', effect: 'Only Kansas residents get a state return here. Any other state shows federal tax only, with a notice that the state is not calculated.' },
    workState: { what: 'The state your paychecks are earned in, or "Not working" if you have no wages.', where: 'Your W-2 box 15.', effect: 'Choosing Missouri adds a Missouri nonresident return, and Kansas then credits the Missouri tax. "Not working" hides the wage inputs. Other states are not supported.' },
    worksInKCMO: { what: 'Tick if you work inside Kansas City, Missouri city limits, even some days.', where: 'Your employer\'s work address; W-2 boxes 18 and 19 show KCMO earnings tax.', effect: 'Turns on the KCMO earnings-tax tab. Kansas credits unrefunded KCMO tax, and days worked outside the city can make part of the KCMO tax refundable.' },
    paysEstimates: { what: 'Tick if you make, or should make, quarterly estimated tax payments.', where: 'You make them if your income has no (or too little) withholding.', effect: 'Shows the Estimated taxes and Payment planner tabs, which check the federal (Form 2210) and Kansas (K-210) penalty and say what to pay next.' },
    showPlanner: { what: 'Always show the Conversion planner tab.', where: 'Your choice.', effect: 'Display only. The tab already appears once a Roth conversion is entered.' },

    /* ---------- Earned income ---------- */
    wages: { what: 'Taxable wages for the year, from all employers.', where: 'W-2 box 1 (add the W-2s of every job).', effect: 'Taxed as ordinary income and included in AGI. Payroll HSA contributions are already left out of box 1.' },
    fedWithholdingW2: { what: 'Federal income tax your employer already sent to the IRS.', where: 'W-2 box 2.', effect: 'Counts as tax paid. It reduces the balance due and counts toward the estimated-tax safe harbor, treated as paid evenly through the year.' },
    ssTaxW2: { what: 'Social Security tax withheld from your pay.', where: 'W-2 box 4.', effect: 'None. Shown for completeness only.' },
    medicareTaxW2: { what: 'Medicare tax withheld from your pay.', where: 'W-2 box 6.', effect: 'None. Shown for completeness only.' },
    moWages: { what: 'Wages earned in Missouri.', where: 'W-2 box 16, the Missouri row.', effect: 'Sets how much income Missouri taxes on a nonresident return. Kansas then gives a credit for that Missouri tax.' },
    moWithholding: { what: 'Missouri income tax withheld.', where: 'W-2 box 17, the Missouri row.', effect: 'Counts against the Missouri tax. Any Missouri tax paid also becomes a Kansas credit and part of the state income tax in the SALT deduction.' },
    ksWages: { what: 'Wages Kansas shows for you.', where: 'W-2 box 16, the Kansas row.', effect: 'For your records only. Kansas taxes residents on all income, so this figure does not change the tax.' },
    ksWithholding: { what: 'Kansas income tax withheld from your pay.', where: 'W-2 box 17, the Kansas row.', effect: 'Counts as Kansas tax paid and lowers the Kansas balance due. It also counts toward the state income tax in the federal SALT deduction.' },
    localWagesKCMO: { what: 'Wages subject to Kansas City, Missouri earnings tax.', where: 'W-2 box 18.', effect: 'Sets the KCMO earnings tax and the refund for days outside the city. Check whether it covers the full year or only part of it, and count days for the same period.' },
    kcmoWithheld: { what: 'KCMO earnings tax your employer withheld.', where: 'W-2 box 19.', effect: 'Sets the KCMO refund claim and the Kansas credit for KCMO tax you do not get back.' },
    hsaPayroll: { what: 'HSA money taken from your paycheck.', where: 'W-2 box 12, code W.', effect: 'Already left out of W-2 box 1, so it is never deducted again. It is entered only to check the HSA limit. Entering it here and also as a direct contribution triggers a double-deduction stop.' },
    spouseHsaPayroll: { what: 'HSA money taken from your spouse\'s paycheck.', where: 'Your spouse\'s W-2, box 12, code W.', effect: 'Already left out of their W-2 box 1, so it is never deducted again. It counts toward their HSA limit (and the shared family limit). Entering it here and also as a direct contribution triggers a double-deduction stop.' },
    spouseHasHsa: { what: 'Tick this if your spouse has an HSA of their own.', where: 'Your spouse\'s HSA custodian statements or Form 5498-SA.', effect: 'Adds their contributions to the HSA deduction and tests them against the limit. With family coverage you share one family limit of {$federal.hsa.limit.family}; with separate self-only plans each of you gets {$federal.hsa.limit.self}. Each of you adds the {$federal.hsa.catchUp} catch-up from age {#federal.hsa.catchUpAge}.' },
    spouseHsaDirect: { what: 'HSA money your spouse deposited themselves, outside payroll.', where: 'Form 8889 line 2 for your spouse (the second Form 8889).', effect: 'A deduction that lowers AGI, up to the limit. Together with your own it is capped at the combined family limit if you have family coverage. Entering the same money as payroll contributions deducts it twice, which the tool stops.' },

    /* ---------- Retirement ---------- */
    pension: { what: 'The taxable part of a pension or annuity.', where: '1099-R box 2a.', effect: 'Taxed as ordinary income and included in AGI. Fully taxable to Kansas.' },
    plan401k: { what: 'Taxable withdrawals from a 401(k) or 403(b).', where: '1099-R box 2a.', effect: 'Ordinary income, included in AGI. It is not part of the Form 8606 IRA basis calculation.' },
    iraDist: { what: 'Withdrawals from your own traditional IRAs. Not inherited IRAs and not the conversion.', where: '1099-R box 1 (gross amount).', effect: 'Taxable except for the share that is after-tax basis (Form 8606 pro-rata rule). It raises AGI and counts toward the 8606 balance.' },
    inheritedIraDist: { what: 'Withdrawals from an IRA you inherited.', where: 'Its own 1099-R, box 2a.', effect: 'Fully taxable ordinary income. It raises AGI and uses up bracket room before any conversion, but it can never be converted to a Roth.' },
    rothConversion: { what: 'The amount you move from your traditional IRA to a Roth IRA this year. This is the figure you are solving for.', where: 'A planning number now; later 1099-R code 2 or 7 and Form 8606.', effect: 'The taxable part (after the pro-rata basis share) is added to ordinary income, raising AGI, tax, Kansas tax and Medicare IRMAA two years later. The Conversion planner shows the cost of it.' },
    conversionDate: { what: 'The date the conversion is made.', where: 'Your custodian\'s confirmation.', effect: 'Used for the annualized estimated-tax method: income that arrives late in the year can lower the quarterly payments required before then.' },
    iraBasis: { what: 'Money you put into traditional IRAs that was already taxed (nondeductible contributions).', where: 'Last year\'s Form 8606, line 14. Leave blank if you never made nondeductible contributions.', effect: 'Part of each distribution or conversion comes back tax-free in proportion to basis divided by the total IRA value (the pro-rata rule). More basis means less taxable income.' },
    iraBalanceBefore: { what: 'What all your own traditional IRAs are worth today, before the conversion. Optional.', where: 'Current account statements. Leave out inherited IRAs and 401(k)s.', effect: 'Fill it in while planning. The December 31 value Form 8606 needs is then worked out as this minus the conversion and distributions, so it stays right as you change the conversion. It only matters when you have after-tax basis.' },
    iraYearEndBalance: { what: 'The December 31 value of all your own traditional IRAs, after the conversion.', where: 'Year-end statements; Form 8606 line 6.', effect: 'Part of the pro-rata denominator, so it decides what share of a conversion is tax-free. It only matters when you have after-tax basis. Excludes inherited IRAs and 401(k)s.' },
    inheritedIraBalance: { what: 'The balance of an IRA you inherited.', where: 'The account statement.', effect: 'Only used to warn you if a conversion would have to come from an inherited IRA, which is not allowed. It is left out of Form 8606.' },
    fedWithholding1099R: { what: 'Federal tax withheld from pension and IRA payments.', where: '1099-R box 4.', effect: 'Counts as federal tax paid, like W-2 withholding.' },
    stateWithholding1099R: { what: 'Kansas tax withheld from pension and IRA payments.', where: '1099-R box 14.', effect: 'Counts as Kansas tax paid and as state income tax in the federal SALT deduction.' },

    /* ---------- Investment income ---------- */
    interest: { what: 'Taxable interest from banks, CDs and corporate bonds.', where: '1099-INT box 1.', effect: 'Ordinary income and net investment income, included in AGI. Fully taxable to Kansas.' },
    usTreasuryInterest: { what: 'Interest on savings bonds and Treasury securities.', where: '1099-INT box 3.', effect: 'Taxed federally like other interest, but Kansas and Missouri subtract it.' },
    taxExemptNonKS: { what: 'Municipal bond interest from issuers outside Kansas.', where: '1099-INT box 8, or 1099-DIV box 12 for funds.', effect: 'Not federal taxable income, but Kansas adds it back. It still counts toward Social Security taxation and Medicare IRMAA.' },
    taxExemptKS: { what: 'Municipal bond interest from Kansas issuers.', where: 'The same boxes as above, for Kansas bonds.', effect: 'Not taxed federally or by Kansas. It still counts toward Social Security taxation and IRMAA.' },
    taxExemptMoIssuers: { what: 'The part of the non-Kansas municipal interest that comes from Missouri issuers.', where: 'Your broker\'s municipal bond detail.', effect: 'Missouri adds back municipal interest from other states only, so this part is not added back there.' },
    stGain: { what: 'Gains or losses on assets held a year or less.', where: '1099-B, or Schedule D line 7. Enter a loss with a minus sign.', effect: 'Taxed as ordinary income. Losses offset gains, then up to {$federal.capitalLoss.annualLimit.*} a year reduces other income.' },
    ltGain: { what: 'Gains or losses on assets held more than a year, not counting capital gain distributions.', where: '1099-B, or Schedule D. Capital gain distributions go under Dividends.', effect: 'Taxed at the lower long-term rates and counted as net investment income. Losses offset gains, then up to {$federal.capitalLoss.annualLimit.*} a year reduces other income.' },
    stCarryover: { what: 'Short-term losses from earlier years you could not use.', where: 'Last year\'s Capital Loss Carryover Worksheet, line 8.', effect: 'Offsets this year\'s gains first, which lowers tax.' },
    ltCarryover: { what: 'Long-term losses from earlier years you could not use.', where: 'Last year\'s Capital Loss Carryover Worksheet, line 13.', effect: 'Offsets this year\'s gains first, which lowers tax.' },
    section199aDividends: { what: 'The part of your dividends from real estate investment trusts (REITs), including REITs held inside mutual funds and ETFs, that qualifies for the business income deduction.', where: '1099-DIV box 5 (Section 199A dividends). It is already counted in box 1a, so do not add it to the holdings table twice. Last year\'s return: Form 8995 line 6 (qualified REIT dividends), and the resulting deduction on Form 1040 line 13a.', effect: 'Deducts {%federal.qbi.rate} of it from taxable income (Form 8995, 1040 line 13a), limited to {%federal.qbi.rate} of taxable income less qualified dividends and net capital gain. It does not change AGI, so Kansas, Social Security, NIIT and IRMAA are unaffected.' },
    foreignTaxPaid: { what: 'Income tax foreign countries withheld on dividends or interest from funds and stocks.', where: '1099-DIV box 7, or 1099-INT box 6. Brokers also list it by country in a foreign tax summary. Last year\'s return: Schedule 3 line 1 is the credit you took; if you filed Form 1116, line 9 is the foreign tax paid.', effect: 'Becomes a federal credit that reduces income tax dollar for dollar. Up to {$federal.foreignTaxCredit.directLimit.*} it goes straight on Schedule 3 line 1; above that you file Form 1116 and the credit is capped by your foreign-source share of taxable income. It does not reduce NIIT, Kansas or Missouri tax.' },
    foreignSourceIncome: { what: 'Your income from foreign sources that the foreign tax was paid on, after the deductions Form 1116 allocates to it.', where: 'Your broker\'s foreign tax summary. Last year\'s return: Form 1116 line 15 (net foreign-source income) shows the kind of figure wanted; it is blank if you used the no-Form-1116 election.', effect: 'Used only when foreign tax is above {$federal.foreignTaxCredit.directLimit.*}: the credit cannot exceed income tax times this amount divided by taxable income. A gross figure slightly overstates the cap, which rarely binds for fund investors.' },
    otherIncome: { what: 'Other taxable income not listed elsewhere.', where: 'Schedule 1, Part I.', effect: 'Added to ordinary income and AGI as entered. Use sparingly: the tool does not model what the income is.' },

    /* ---------- Social Security and adjustments ---------- */
    ssBenefits: { what: 'Your Social Security benefits for the year.', where: 'SSA-1099 box 5 (net benefits), or a planning figure.', effect: 'Up to 85% becomes taxable once income passes the thresholds, which adds tax and raises AGI. Kansas subtracts {%kansas.modifications.socialSecuritySubtractPct} of the federally taxable amount.' },
    spouseSsBenefits: { what: 'Your spouse\'s Social Security benefits.', where: 'Their SSA-1099 box 5.', effect: 'Added to yours for the taxable-benefit test. Up to 85% may become taxable federally. Kansas subtracts {%kansas.modifications.socialSecuritySubtractPct} of the federally taxable amount.' },
    medicarePremiums: { what: 'Medicare Parts B, D and Medicare Advantage premiums you paid.', where: 'SSA-1099 (taken out of your benefit), plus anything paid directly.', effect: 'A medical expense. It helps only if you itemize and total medical costs pass {%federal.medical.floorPct} of AGI.' },
    hsaDirect: { what: 'HSA money you deposited yourself, outside payroll.', where: 'Form 8889 line 2.', effect: 'A deduction that lowers AGI, up to the HSA limit for your coverage and age. Entering the same money as payroll contributions deducts it twice, which the tool stops.' },
    hsaCoverage: { what: 'Whether your health plan covers just you or your family.', where: 'Your health plan documents.', effect: 'Sets the HSA limit: {$federal.hsa.limit.self} self-only or {$federal.hsa.limit.family} family, plus {$federal.hsa.catchUp} at age {#federal.hsa.catchUpAge}+. If your spouse also has an HSA, family means one shared family limit and self-only means each of you has your own plan and your own limit.' },
    hsaMonths: { what: 'How many months of the year you were HSA-eligible.', where: 'Months you were covered by a qualifying high-deductible plan.', effect: 'Prorates the HSA limit (for your spouse too, if they have an HSA). Twelve months gives the full limit. Contributions above the limit are not deductible.' },
    otherAdjustments: { what: 'Other adjustments to income, such as the student loan interest deduction or a deductible IRA contribution.', where: 'Schedule 1, Part II.', effect: 'Subtracted from income to reach AGI, so it lowers federal tax, Kansas tax and every AGI-based threshold. It is not capped here, so enter only amounts you can deduct. Your spouse\'s HSA has its own boxes above.' },

    /* ---------- Medical ---------- */
    healthPremiums: { what: 'Health insurance premiums you pay with after-tax money.', where: 'Insurer statements. Leave out premiums paid through payroll.', effect: 'Medical expense. Helps only if you itemize and total medical costs pass {%federal.medical.floorPct} of AGI.' },
    ltcPremiumsYou: { what: 'Your long-term-care insurance premiums.', where: 'Insurer statement.', effect: 'Medical expense, limited by an age-based cap, and only if you itemize past the {%federal.medical.floorPct}-of-AGI floor.' },
    ltcPremiumsSpouse: { what: 'Your spouse\'s long-term-care insurance premiums.', where: 'Insurer statement.', effect: 'Medical expense, limited by an age-based cap, and only if you itemize past the {%federal.medical.floorPct}-of-AGI floor.' },
    dentalVision: { what: 'Out-of-pocket dental and vision costs.', where: 'Receipts and statements.', effect: 'Medical expense. Helps only if total medical costs pass {%federal.medical.floorPct} of AGI and you itemize.' },
    prescriptions: { what: 'Out-of-pocket prescription costs.', where: 'Pharmacy records.', effect: 'Medical expense. Helps only if total medical costs pass {%federal.medical.floorPct} of AGI and you itemize.' },
    doctorOther: { what: 'Doctors, hospital, lab and other medical costs you paid yourself.', where: 'Statements and receipts, after insurance.', effect: 'Medical expense. Helps only if total medical costs pass {%federal.medical.floorPct} of AGI and you itemize.' },
    miles: { what: 'Miles driven to medical care in that part of the year.', where: 'Your mileage log.', effect: 'Multiplied by the IRS medical mileage rate and added to medical expenses, which help only above the {%federal.medical.floorPct}-of-AGI floor.' },

    /* ---------- Itemized deductions ---------- */
    realEstateTax: { what: 'Property tax on your home and land.', where: 'The county tax statement.', effect: 'Itemized deduction (SALT), with state income tax and vehicle tax, up to a cap of {$federal.saltCap.cap.*}; the cap shrinks at high income. Kansas also allows it as an itemized deduction.' },
    personalPropertyTax: { what: 'Personal property tax, such as vehicle tax.', where: 'The county tax statement.', effect: 'Itemized deduction (SALT), counted toward the same cap as property tax and state income tax.' },
    saltIncomeTaxMode: { what: 'How the state and local income tax in the SALT deduction is figured.', where: 'Your choice.', effect: 'Automatic adds state withholding and the Kansas estimates dated in the year. Manual lets you enter your own total. Only tax paid in the calendar year counts, whatever year it is for.' },
    stateLocalIncomeTaxManual: { what: 'Your own total of state and local income tax paid in the year.', where: 'Withholding plus estimates plus any balance paid.', effect: 'Replaces the automatic figure in the SALT deduction.' },
    saltPriorYearPaid: { what: 'A state income tax balance you paid this year for last year.', where: 'E.g. the Kansas balance paid with last year\'s return in April.', effect: 'Counts as state tax paid this year in the SALT deduction, because it is the date of payment that matters.' },
    mortgageInterest: { what: 'Interest paid on your home mortgage.', where: 'Form 1098 box 1.', effect: 'Itemized deduction. The tool uses the larger of itemized deductions or the standard deduction.' },
    mortgageInsurance: { what: 'Mortgage insurance premiums.', where: 'Form 1098 box 5.', effect: 'Itemized deduction, where allowed for the year. It helps only if you itemize.' },
    charityCash: { what: 'Gifts of cash or by check or card.', where: 'Receipts and bank records.', effect: 'Itemized deduction up to {%federal.charitable.agiLimitCashPct} of AGI. If you do not itemize, a gift deduction of up to {$federal.charitable.nonItemizer.*} still applies.' },
    charityNonCash: { what: 'Donated goods, at thrift-store (fair market) value.', where: 'Your donation receipts or list.', effect: 'Itemized deduction up to {%federal.charitable.agiLimitNonCashPct} of AGI. Over {$federal.charitable.nonCashWarn8283} needs Form 8283; over {$federal.charitable.nonCashWarnAppraisal} needs an appraisal.' },
    ack8283: { what: 'Your confirmation that you will file Form 8283 for non-cash gifts.', where: 'The form is filed with your return.', effect: 'Clears a warning only. It does not change the tax.' },

    /* ---------- Kansas ---------- */
    ksFthbContribution: { what: 'Money you put into a Kansas first-time home buyer savings account this year.', where: 'Your bank statements for the account and Kansas Schedule FHBS.', effect: 'Kansas subtracts it from income, up to {$kansas.firstTimeHomeBuyer.annualLimit.*} a year per account for your filing status (lifetime contributions are capped at {$kansas.firstTimeHomeBuyer.lifetimeLimit.*}, which this tool does not track). Lowers Kansas tax only; there is no federal deduction. Amounts above the annual limit are ignored with a warning.' },
    ksOtherAdditions: { what: 'Kansas additions not covered elsewhere.', where: 'Kansas Schedule S.', effect: 'Increases Kansas income, and so Kansas tax.' },
    ksOtherSubtractions: { what: 'Kansas subtractions not covered elsewhere.', where: 'Kansas Schedule S.', effect: 'Reduces Kansas income, and so Kansas tax.' },

    /* ---------- Last year (safe harbor) ---------- */
    priorFedAgi: { what: 'Your adjusted gross income last year.', where: 'Last year\'s 1040 line 11.', effect: 'Above {$federal.estimatedTax.highIncomeAgi.*} the prior-year safe harbor rises from {%federal.estimatedTax.safeHarborPriorPct} to {%federal.estimatedTax.safeHarborPriorHighPct} of last year\'s tax.' },
    priorFedTax: { what: 'Your total federal tax last year.', where: 'Last year\'s 1040 line 24.', effect: 'Sets the federal safe harbor: pay this percentage of last year\'s tax and there is no underpayment penalty, however large this year\'s tax is. Use the tax shown on the return as originally filed unless your preparer says otherwise.' },
    priorKsTax: { what: 'Your Kansas tax last year.', where: 'Last year\'s K-40 line 18.', effect: 'Sets the Kansas safe harbor: paying {%kansas.estimatedTax.safeHarborPriorPct} of last year\'s Kansas tax avoids the underpayment penalty.' },
    priorMoTax: { what: 'Your Missouri tax last year.', where: 'Last year\'s MO-1040.', effect: 'Sets the Missouri safe harbor for estimated payments.' },

    /* ---------- KCMO tab ---------- */
    kcmoDaysWorked: { what: 'Total days you worked, anywhere, in the period W-2 box 18 covers.', where: 'RD-109NR line 1. Your own calendar or records; leave days are not worked days.', effect: 'The bottom of the outside-the-city share. More days worked (with the outside days held the same) shrinks the share and the refund. This tool does not track days; count them yourself.' },
    kcmoDaysOutside: { what: 'Whole days you worked entirely outside Kansas City, Missouri. Days you worked from home outside the city count the same as travel days.', where: 'RD-109NR line 2. Your own calendar or records. Your employer signs the RD-109NR and the city may ask for documentation of the days.', effect: 'The top of the outside share. Wages times this share (over total days worked) is excluded from the earnings tax, so each added day raises the refund. A day with any work inside the city, even part of a day, does not count. This is for people who live outside Kansas City; residents owe the tax on all their earnings wherever earned.' },

    /* ---------- Payment planner ---------- */
    payAsOf: { what: 'The date the plan is run as of.', where: 'Today, or a date you want to test.', effect: 'The next installment due on or after this date is the "next" payment, and dividends dated after it count as already scheduled.' },
    divMode: { what: 'How to project dividends for the rest of the year.', where: 'Your choice.', effect: 'Pace scales what has arrived to a full year, never below what is logged. "Nothing more" uses only the log. Manual adds the amounts you enter. The projection drives the estimated tax.' },
    divRemO: { what: 'Ordinary dividends you still expect this year.', where: 'Your fund companies\' payment schedules.', effect: 'Added to what is logged. It raises projected income and the amount to pay.' },
    divRemQ: { what: 'The qualified part of those expected dividends.', where: 'Last year\'s 1099-DIV box 1b ratio is a good guide.', effect: 'Qualified dividends are taxed at the lower long-term rates, so a higher share lowers the tax.' },

    /* ---------- Table columns (not form fields) ---------- */
    divEntry: { what: 'Whether to type dividend totals or one row per fund.', where: 'Your own choice. Totals from your 1099-DIV forms are enough for the tax figures.', effect: 'Only the selected kind is counted; the other keeps its figures. By holding is needed for the Payment planner\'s dividend log and for Treasury-fund checks.' },
    divOrdinary: { what: 'All ordinary dividends for the year, including the qualified part.', where: '1099-DIV box 1a, added across every account. Last year\'s return: Form 1040 line 3b.', effect: 'Taxed as ordinary income except the qualified part, and counted as net investment income.' },
    divQualified: { what: 'The part of ordinary dividends that gets the lower capital gain rates.', where: '1099-DIV box 1b, added across every account. Last year\'s return: Form 1040 line 3a. During the year, choose % and use last year\'s 3a divided by 3b.', effect: 'Taxed at the lower rates. It is part of box 1a, never more. Choose $ for a dollar figure or % for a share of ordinary dividends.' },
    divCapGainDist: { what: 'Capital gain distributions paid by funds.', where: '1099-DIV box 2a, added across every account. Last year\'s return: Schedule D line 13.', effect: 'Taxed as long-term gain and counted as net investment income.' },
    divUsgo: { what: 'The dollars of ordinary dividends that come from U.S. government obligations.', where: 'Each fund company\'s yearly "U.S. government obligations" statement: multiply its percentage by that fund\'s ordinary dividends and add the results.', effect: 'Subtracted for Kansas and Missouri, lowering state tax. It has no federal effect.' },
    'h.reit': { what: 'The part of this fund\'s ordinary dividends that comes from real estate investment trusts.', where: '1099-DIV box 5 (Section 199A dividends). It is already inside box 1a. Last year\'s return: Form 8995 line 6 shows the total.', effect: 'Deducts 20% of it from taxable income (1040 line 13a). It does not change AGI.' },
    'h.foreignTax': { what: 'Foreign tax withheld on this fund\'s dividends.', where: '1099-DIV box 7. Last year\'s return: Schedule 3 line 1 (credit) and Form 1116 line 9 (tax paid) show the total.', effect: 'Becomes a credit against federal income tax. Above the direct limit it needs Form 1116.' },
    'h.name': { what: 'A name for each fund or account paying dividends.', where: 'Your 1099-DIV.', effect: 'Labels the row. A Payment planner log entry with the same name replaces this row\'s yearly amounts.' },
    'h.ordinary': { what: 'Total ordinary dividends from this fund.', where: '1099-DIV box 1a.', effect: 'Taxable as ordinary income, and counted as net investment income. The qualified part is taxed at lower rates.' },
    holdQualMode: { what: 'Whether you type each fund\'s qualified dividends as dollars or as a percent of its ordinary dividends.', where: 'Your own choice. Percent suits estimating during the year; dollars match the 1099-DIV at year end.', effect: 'Applies to every row. Switching converts what you have entered, so the totals do not change.' },
    'h.qualPct': { what: 'The share of the ordinary dividend that is qualified.', where: 'The fund company\'s qualified percentage, or last year\'s box 1b divided by box 1a.', effect: 'You type it when Percent is selected; with Dollars it is worked out from box 1b.' },
    'h.qualified': { what: 'The part of the ordinary dividends that is qualified, in dollars.', where: '1099-DIV box 1b. It is part of box 1a, never more.', effect: 'Taxed at 0%, 15% or 20% instead of ordinary rates. You type it when Dollars is selected; with Percent it is worked out. A blank Payment planner log entry uses this share.' },
    'h.capGainDist': { what: 'Capital gain distributions from the fund.', where: '1099-DIV box 2a.', effect: 'Taxed as long-term gain and counted as net investment income.' },
    'h.usgoPct': { what: 'The share of the fund\'s income that comes from U.S. government obligations.', where: 'The fund company\'s annual "U.S. government obligations" statement.', effect: 'That share of the ordinary dividend is subtracted for Kansas and Missouri, lowering state tax. It has no federal effect.' },
    'h.treasuryFund': { what: 'Tick for Treasury bill funds such as SGOV.', where: 'The fund\'s fact sheet.', effect: 'Their dividends are ordinary, never qualified. The tool shows an error if a row marked this way has a qualified amount.' },
    'div.date': { what: 'The date the dividend was paid.', where: 'Your brokerage activity or the fund\'s payment schedule.', effect: 'Places the income in the right estimated-tax quarter, which matters for the annualized method.' },
    'div.name': { what: 'The fund or account that paid it.', where: 'Your brokerage statement.', effect: 'Matches a holding on the Income tab. Its yearly total then comes from this log and the projection.' },
    'div.ordinary': { what: 'The ordinary dividend paid on that date.', where: 'Brokerage activity (1099-DIV box 1a at year end).', effect: 'Added to projected income.' },
    'div.qualified': { what: 'The qualified part of that dividend.', where: 'Brokerage activity or box 1b at year end. Leave blank to use the holding\'s percentage from the Income tab.', effect: 'Taxed at the lower long-term rates. Never more than the ordinary amount. Type 0 if none of it is qualified.' },
    'est.amount': { what: 'An estimated payment you made.', where: 'Your bank or the IRS / Kansas payment confirmation.', effect: 'Counts against the tax for the year and the penalty test for its quarter.' },
    'est.date': { what: 'The date you made that payment.', where: 'The payment confirmation.', effect: 'Decides the quarter the payment counts for. For Kansas it also decides which year\'s SALT deduction it falls in: only payments dated in the year count.' }
  };

  /* ---------- text with config tokens ---------- */
  function cfgValue(path, ctx) {
    var cfg = ctx && ctx.cfg, fs = ctx && ctx.input ? C.fsKey(ctx.input.filingStatus) : 'single';
    if (!cfg) return null;
    var v = C.get(cfg, path.replace(/\.\*$/, '.' + fs));
    return v === undefined ? null : v;
  }
  function fill(text, ctx) {
    return text.replace(/\{([$%#])([^}]+)\}/g, function (all, kind, path) {
      var v = cfgValue(path, ctx);
      if (v === null || typeof v !== 'number') return '(not yet published)';
      if (kind === '$') return '$' + v.toLocaleString('en-US');
      if (kind === '%') return String(Math.round(v * 1000) / 10) + '%';
      return String(v);
    });
  }

  function get(key, ctx) {
    var e = H[key];
    if (!e) return null;
    return { what: fill(e.what, ctx), where: fill(e.where, ctx), effect: fill(e.effect, ctx) };
  }

  /* ---------- the popup: one shared element, positioned beside the focused icon ---------- */
  var tip = null, owner = null;
  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'help-tip';
    tip.setAttribute('role', 'tooltip');
    tip.id = 'help-tip';
    tip.hidden = true;
    document.body.appendChild(tip);
    return tip;
  }
  function part(label, text) {
    var p = document.createElement('p');
    var b = document.createElement('b');
    b.textContent = label;
    p.appendChild(b);
    p.appendChild(document.createTextNode(' ' + text));
    return p;
  }
  function show(btn) {
    var info = get(btn.getAttribute('data-help'), TA.help.context ? TA.help.context() : null);
    if (!info) return;
    var t = ensureTip();
    while (t.firstChild) t.removeChild(t.firstChild);
    t.appendChild(part('What it is', info.what));
    t.appendChild(part('Where to find it', info.where));
    t.appendChild(part('How it affects your return', info.effect));
    t.hidden = false;
    owner = btn;
    btn.setAttribute('aria-describedby', 'help-tip');
    var r = btn.getBoundingClientRect();
    var w = t.offsetWidth, hgt = t.offsetHeight;
    var left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    var top = r.bottom + 6;
    if (top + hgt > window.innerHeight - 8) top = Math.max(8, r.top - hgt - 6);
    t.style.left = left + 'px';
    t.style.top = top + 'px';
  }
  function hide() {
    if (tip) tip.hidden = true;
    if (owner) owner.removeAttribute('aria-describedby');
    owner = null;
  }

  var installed = false;
  function install() {
    if (installed) return;
    installed = true;
    function btnOf(e) { return e.target && e.target.closest ? e.target.closest('.info-btn') : null; }
    document.addEventListener('mouseover', function (e) { var b = btnOf(e); if (b && b !== owner) show(b); });
    document.addEventListener('mouseout', function (e) { var b = btnOf(e); if (b && b === owner && document.activeElement !== b) hide(); });
    document.addEventListener('focusin', function (e) { var b = btnOf(e); if (b) show(b); });
    document.addEventListener('focusout', function (e) { if (btnOf(e)) hide(); });
    document.addEventListener('click', function (e) {
      var b = btnOf(e);
      if (b) { e.preventDefault(); if (owner === b && tip && !tip.hidden && b.getAttribute('data-pinned')) { b.removeAttribute('data-pinned'); hide(); } else { show(b); b.setAttribute('data-pinned', '1'); } }
      else hide();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, true);
  }

  /* The small (i) button placed next to a label or column heading. */
  function icon(key, label) {
    if (!H[key]) return null;
    install();
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'info-btn';
    b.setAttribute('data-help', key);
    b.setAttribute('aria-label', 'About: ' + (label || key));
    b.textContent = 'i';
    return b;
  }

  TA.help = { entries: H, get: get, icon: icon, fill: fill, context: null };
})(typeof globalThis !== 'undefined' ? globalThis : this);
