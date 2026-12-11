/**
 * PDF generation utility for Property Evaluation reports
 * Uses jsPDF + jspdf-autotable for branded report output
 */

import type jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import {
  formatFactor as factor,
  formatEur,
  formatEur2,
  formatPct as pct,
  formatPctFromDecimal as pctFromDecimal,
} from "@/common/utils/formatters"
import type {
  EvaluationResults,
  PropertyEvaluationState,
} from "@/models/propertyEvaluation"

import {
  addFooter,
  addHeader,
  addHighlight,
  addSection,
  addSectionTitle,
  BRAND_INK,
  BRAND_RED,
  createPdfDocument,
  ensureSpace,
  TEXT_MUTED,
  tableOptions,
  toPdfText,
} from "../common/PdfHelpers"

/******************************************************************************
                              Constants
******************************************************************************/

/** Money in the app format, made safe for the PDF fonts. */
const eur = (amount?: number) => toPdfText(formatEur(amount))
const eur2 = (amount: number) => toPdfText(formatEur2(amount))

/******************************************************************************
                              Functions
******************************************************************************/

/** Rows of the Property Overview section (shared by both variants). */
function propertyOverviewRows(
  state: PropertyEvaluationState,
  results: EvaluationResults,
): [string, string][] {
  return [
    ["Purchase Price", eur(state.propertyInfo.purchasePrice)],
    ["Living Space", `${state.propertyInfo.squareMeters} m²`],
    ["Price per m²", eur2(results.pricePerM2)],
    ["Broker Fee", pct(state.propertyInfo.brokerFeePercent)],
    ["Notary Fee", pct(state.propertyInfo.notaryFeePercent)],
    ["Land Registry Fee", pct(state.propertyInfo.landRegistryFeePercent)],
    ["Transfer Tax", pct(state.propertyInfo.transferTaxPercent)],
    [
      "Total Closing Costs",
      `${eur(results.totalClosingCosts)} (${pctFromDecimal(results.totalClosingCostsPct)})`,
    ],
    ["Total Investment", eur(results.totalInvestment)],
  ]
}

/** Rows of the Financing section (shared by both variants). */
function financingRows(
  state: PropertyEvaluationState,
  results: EvaluationResults,
): [string, string][] {
  return [
    ["Loan Percentage", pct(state.financing.loanPercent)],
    ["Loan Amount", eur(results.loanAmount)],
    ["Equity Required", eur(results.equity)],
    ["Interest Rate", pct(state.financing.interestRatePercent)],
    ["Repayment Rate", pct(state.financing.repaymentRatePercent)],
    ["Monthly Interest (Yr 1)", eur(results.monthlyInterestYr1)],
    ["Monthly Repayment (Yr 1)", eur(results.monthlyRepaymentYr1)],
    ["Total Debt Service", `${eur(results.monthlyDebtService)} / mo`],
  ]
}

/** Owner-occupier variant: cost of ownership focus. */
function addOwnerOccupierReport(
  doc: jsPDF,
  state: PropertyEvaluationState,
  results: EvaluationResults,
  startY: number,
): void {
  const monthlyCost = results.totalHausgeldMonthly + results.monthlyDebtService

  let y = addHighlight(
    doc,
    { label: "Monthly Cost of Ownership", value: `${eur(monthlyCost)} / mo` },
    startY,
  )
  y = addSection(
    doc,
    "1. Property Overview",
    propertyOverviewRows(state, results),
    y,
  )
  y = addSection(
    doc,
    "2. Operating Costs",
    [
      ["Total Hausgeld", `${eur(results.totalHausgeldMonthly)} / mo`],
      ["Allocable Costs", `${eur(results.allocableCostsMonthly)} / mo`],
      [
        "Property Tax (Grundsteuer)",
        `${eur(state.operatingCosts.propertyTaxMonthly)} / mo`,
      ],
      ["Non-Allocable Costs", `${eur(results.nonAllocableCostsMonthly)} / mo`],
    ],
    y,
  )
  y = addSection(doc, "3. Financing", financingRows(state, results), y)
  addSection(
    doc,
    "4. Monthly Cost Breakdown",
    [
      ["Management Costs (Hausgeld)", eur(results.totalHausgeldMonthly)],
      ["Interest", eur(results.monthlyInterestYr1)],
      ["Repayment / Acquittance", eur(results.monthlyRepaymentYr1)],
      ["Total Monthly Cost", eur(monthlyCost)],
    ],
    y,
  )
}

/** Add the year-by-year projection table, its header repeated per page. */
function addAnnualProjection(
  doc: jsPDF,
  results: EvaluationResults,
  startY: number,
): void {
  // Title, header row and at least three years together
  let y = ensureSpace(doc, startY, 40)
  y = addSectionTitle(doc, "8. Annual Cashflow Projection", y + 3.7)

  const base = tableOptions(doc, y)
  autoTable(doc, {
    ...base,
    head: [
      [
        "Year",
        "Cold Rent",
        "Interest",
        "Repayment",
        "Net CF Post-Tax",
        "Prop. Value",
        "Eq. Buildup",
      ],
    ],
    body: results.annualRows.map((row) => [
      String(row.year),
      eur(row.coldRent),
      eur(row.interest),
      eur(row.repayment),
      eur(row.netCfAfterTax),
      eur(row.propertyValue),
      eur(row.equityBuildupAccumulated),
    ]),
    styles: {
      ...base.styles,
      fontSize: 8,
      cellPadding: { top: 1.6, bottom: 1.6, left: 2.5, right: 2.5 },
    },
    headStyles: {
      textColor: [...TEXT_MUTED],
      fontStyle: "bold",
      lineWidth: { bottom: 0.3 },
    },
    columnStyles: {
      0: { cellWidth: 16 },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
    },
    // Right-align the money column headers with their values
    didParseCell: (data) => {
      base.didParseCell?.(data)
      if (data.section === "head" && data.column.index > 0) {
        data.cell.styles.halign = "right"
      }
    },
  })
}

/** Investment variant: full cashflow analysis. */
function addInvestmentReport(
  doc: jsPDF,
  state: PropertyEvaluationState,
  results: EvaluationResults,
  startY: number,
): void {
  const isPositive = results.monthlyCashflowAfterTax >= 0

  let y = addHighlight(
    doc,
    {
      label: "Monthly Cashflow After Taxes",
      value: `${eur(results.monthlyCashflowAfterTax)} / mo`,
      // Ink when positive; royal red only for a negative cashflow
      valueColor: isPositive ? BRAND_INK : BRAND_RED,
      aside: [
        `Gross Yield: ${pctFromDecimal(results.grossRentalYield)}`,
        `Factor: ${factor(results.factorColdRentVsPrice)}`,
      ],
    },
    startY,
  )
  y = addSection(
    doc,
    "1. Property Overview",
    propertyOverviewRows(state, results),
    y,
  )
  y = addSection(
    doc,
    "2. Rent & Yield",
    [
      ["Rent per m²", eur2(state.rent.rentPerSqm)],
      ["Parking Rent", eur(state.rent.parkingRent)],
      ["Cold Rent (monthly)", eur(results.totalColdRentMonthly)],
      ["Warm Rent (monthly)", eur(results.warmRentMonthly)],
      ["Net Cold Rent (yearly)", eur(results.netColdRentAnnual)],
      ["Gross Rental Yield", pctFromDecimal(results.grossRentalYield)],
      [
        "Cold Rent Factor (Kaufpreisfaktor)",
        factor(results.factorColdRentVsPrice),
      ],
    ],
    y,
  )
  y = addSection(
    doc,
    "3. Operating Costs",
    [
      ["Allocable Costs", `${eur(results.allocableCostsMonthly)} / mo`],
      ["Non-Allocable Costs", `${eur(results.nonAllocableCostsMonthly)} / mo`],
      ["Total Hausgeld", `${eur(results.totalHausgeldMonthly)} / mo`],
    ],
    y,
  )
  y = addSection(doc, "4. Financing", financingRows(state, results), y)
  y = addSection(
    doc,
    "5. Monthly Cashflow",
    [
      ["Warm Rent", eur(results.warmRentMonthly)],
      ["- Management Costs", eur(results.totalHausgeldMonthly)],
      ["- Debt Service", eur(results.monthlyDebtService)],
      ["= Cashflow Before Tax", eur(results.monthlyCashflowPretax)],
      [
        results.monthlyTaxBenefit >= 0 ? "+ Tax Benefit" : "- Tax",
        eur2(results.monthlyTaxBenefit),
      ],
      ["= Cashflow After Tax", eur(results.monthlyCashflowAfterTax)],
    ],
    y,
  )
  y = addSection(
    doc,
    "6. Tax Calculation",
    [
      ["AfA Depreciation Rate", pct(state.rent.depreciationRatePercent)],
      ["Building Share", pct(state.rent.buildingSharePercent)],
      ["AfA Basis", eur(results.afaBasis)],
      ["Annual AfA", eur(results.annualAfa)],
      ["Monthly AfA (display)", eur2(results.monthlyAfaDisplay)],
      ["Marginal Tax Rate", pctFromDecimal(results.personalMarginalTaxRate)],
      [
        "Taxable Property Income (monthly)",
        eur2(results.monthlyTaxablePropertyIncome),
      ],
      [
        results.monthlyTaxBenefit >= 0
          ? "Tax Benefit (monthly)"
          : "Tax (monthly)",
        eur2(results.monthlyTaxBenefit),
      ],
    ],
    y,
  )

  if (results.annualRows.length === 0) return

  y = addSection(
    doc,
    `7. ${results.annualRows.length}-Year KPI Summary`,
    [
      ["Cashflow after tax (all years)", eur(results.totalOperatingCfAfterTax)],
      [
        "+ Assumed sale (value minus loan, before selling costs)",
        eur(results.exitNetSaleProceeds),
      ],
      ["= Total incl. sale", eur(results.totalNetCfAfterTax)],
      ["Total Equity Invested", eur(results.totalEquityInvested)],
      ["Final Equity KPI", eur(results.finalEquityKpi)],
    ],
    y,
  )
  addAnnualProjection(doc, results, y)
}

/******************************************************************************
                              Export
******************************************************************************/

/** Generate and download a branded PDF evaluation report. */
export async function generateEvaluationPdf(
  state: PropertyEvaluationState,
  results: EvaluationResults,
  isOwnerOccupier?: boolean,
): Promise<void> {
  const doc = await createPdfDocument()
  const date = new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })

  const y = addHeader(
    doc,
    "Property Evaluation Report",
    date,
    state.propertyInfo.address,
  )

  if (isOwnerOccupier) {
    addOwnerOccupierReport(doc, state, results, y)
  } else {
    addInvestmentReport(doc, state, results, y)
  }

  // Footer on all pages
  addFooter(doc)

  // Generate filename
  const cleaned = state.propertyInfo.address
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40)
  const slug = cleaned || `${Date.now()}`
  const filename = `heimpath-evaluation-${slug}.pdf`

  doc.save(filename)
}
