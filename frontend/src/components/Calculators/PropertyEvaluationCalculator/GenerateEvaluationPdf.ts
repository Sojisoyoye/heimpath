/**
 * PDF generation utility for Property Evaluation reports
 * Uses jsPDF + jspdf-autotable for branded report output
 */

import i18next, { type TFunction } from "i18next"
import type jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import {
  formatFactor as factor,
  formatEur,
  formatEur2,
  formatNumber,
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
  numbered,
  reportDate,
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

/** `t` for the report's fixed text (evaluate.json, `pdf`). */
type PdfT = TFunction<"evaluate", "pdf">

const pdfT = (): PdfT => i18next.getFixedT(null, "evaluate", "pdf")

/** "€1,234 / mo" in the active language. */
const perMonth = (t: PdfT, amount: number) =>
  t("perMonth", { amount: eur(amount) })

/******************************************************************************
                              Functions
******************************************************************************/

/** Rows of the Property Overview section (shared by both variants). */
function propertyOverviewRows(
  t: PdfT,
  state: PropertyEvaluationState,
  results: EvaluationResults,
): [string, string][] {
  return [
    [t("purchasePrice"), eur(state.propertyInfo.purchasePrice)],
    [
      t("livingSpace"),
      t("area", { value: formatNumber(state.propertyInfo.squareMeters) }),
    ],
    [t("pricePerM2"), eur2(results.pricePerM2)],
    [t("brokerFee"), pct(state.propertyInfo.brokerFeePercent)],
    [t("notaryFee"), pct(state.propertyInfo.notaryFeePercent)],
    [t("landRegistryFee"), pct(state.propertyInfo.landRegistryFeePercent)],
    [t("transferTax"), pct(state.propertyInfo.transferTaxPercent)],
    [
      t("totalClosingCosts"),
      t("amountWithPercent", {
        amount: eur(results.totalClosingCosts),
        percent: pctFromDecimal(results.totalClosingCostsPct),
      }),
    ],
    [t("totalInvestment"), eur(results.totalInvestment)],
  ]
}

/** Rows of the Financing section (shared by both variants). */
function financingRows(
  t: PdfT,
  state: PropertyEvaluationState,
  results: EvaluationResults,
): [string, string][] {
  return [
    [t("loanPercentage"), pct(state.financing.loanPercent)],
    [t("loanAmount"), eur(results.loanAmount)],
    [t("equityRequired"), eur(results.equity)],
    [t("interestRate"), pct(state.financing.interestRatePercent)],
    [t("repaymentRate"), pct(state.financing.repaymentRatePercent)],
    [t("monthlyInterestYr1"), eur(results.monthlyInterestYr1)],
    [t("monthlyRepaymentYr1"), eur(results.monthlyRepaymentYr1)],
    [t("totalDebtService"), perMonth(t, results.monthlyDebtService)],
  ]
}

/** Owner-occupier variant: cost of ownership focus. */
function addOwnerOccupierReport(
  doc: jsPDF,
  state: PropertyEvaluationState,
  results: EvaluationResults,
  startY: number,
): void {
  const t = pdfT()
  const monthlyCost = results.totalHausgeldMonthly + results.monthlyDebtService

  let y = addHighlight(
    doc,
    { label: t("monthlyCostOfOwnership"), value: perMonth(t, monthlyCost) },
    startY,
  )
  y = addSection(
    doc,
    numbered(1, t("propertyOverview")),
    propertyOverviewRows(t, state, results),
    y,
  )
  y = addSection(
    doc,
    numbered(2, t("operatingCosts")),
    [
      [t("totalHausgeld"), perMonth(t, results.totalHausgeldMonthly)],
      [t("allocableCosts"), perMonth(t, results.allocableCostsMonthly)],
      [t("propertyTax"), perMonth(t, state.operatingCosts.propertyTaxMonthly)],
      [t("nonAllocableCosts"), perMonth(t, results.nonAllocableCostsMonthly)],
    ],
    y,
  )
  y = addSection(
    doc,
    numbered(3, t("financing")),
    financingRows(t, state, results),
    y,
  )
  addSection(
    doc,
    numbered(4, t("monthlyCostBreakdown")),
    [
      [t("managementCostsHausgeld"), eur(results.totalHausgeldMonthly)],
      [t("interest"), eur(results.monthlyInterestYr1)],
      [t("repaymentAcquittance"), eur(results.monthlyRepaymentYr1)],
      [t("totalMonthlyCost"), eur(monthlyCost)],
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
  const t = pdfT()
  // Title, header row and at least three years together
  let y = ensureSpace(doc, startY, 40)
  y = addSectionTitle(doc, numbered(8, t("annualProjection")), y + 3.7)

  const base = tableOptions(doc, y)
  autoTable(doc, {
    ...base,
    head: [
      [
        t("columns.year"),
        t("columns.coldRent"),
        t("columns.interest"),
        t("columns.repayment"),
        t("columns.netCfPostTax"),
        t("columns.propertyValue"),
        t("columns.equityBuildup"),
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
  const t = pdfT()
  const isPositive = results.monthlyCashflowAfterTax >= 0
  const hasTaxBenefit = results.monthlyTaxBenefit >= 0

  let y = addHighlight(
    doc,
    {
      label: t("monthlyCashflowAfterTaxes"),
      value: perMonth(t, results.monthlyCashflowAfterTax),
      // Ink when positive; royal red only for a negative cashflow
      valueColor: isPositive ? BRAND_INK : BRAND_RED,
      aside: [
        t("grossYieldAside", {
          value: pctFromDecimal(results.grossRentalYield),
        }),
        t("factorAside", { value: factor(results.factorColdRentVsPrice) }),
      ],
    },
    startY,
  )
  y = addSection(
    doc,
    numbered(1, t("propertyOverview")),
    propertyOverviewRows(t, state, results),
    y,
  )
  y = addSection(
    doc,
    numbered(2, t("rentYield")),
    [
      [t("rentPerM2"), eur2(state.rent.rentPerSqm)],
      [t("parkingRent"), eur(state.rent.parkingRent)],
      [t("coldRentMonthly"), eur(results.totalColdRentMonthly)],
      [t("warmRentMonthly"), eur(results.warmRentMonthly)],
      [t("netColdRentYearly"), eur(results.netColdRentAnnual)],
      [t("grossRentalYield"), pctFromDecimal(results.grossRentalYield)],
      [t("coldRentFactor"), factor(results.factorColdRentVsPrice)],
    ],
    y,
  )
  y = addSection(
    doc,
    numbered(3, t("operatingCosts")),
    [
      [t("allocableCosts"), perMonth(t, results.allocableCostsMonthly)],
      [t("nonAllocableCosts"), perMonth(t, results.nonAllocableCostsMonthly)],
      [t("totalHausgeld"), perMonth(t, results.totalHausgeldMonthly)],
    ],
    y,
  )
  y = addSection(
    doc,
    numbered(4, t("financing")),
    financingRows(t, state, results),
    y,
  )
  y = addSection(
    doc,
    numbered(5, t("monthlyCashflow")),
    [
      [t("warmRent"), eur(results.warmRentMonthly)],
      [t("lessManagementCosts"), eur(results.totalHausgeldMonthly)],
      [t("lessDebtService"), eur(results.monthlyDebtService)],
      [t("cashflowBeforeTax"), eur(results.monthlyCashflowPretax)],
      [
        hasTaxBenefit ? t("plusTaxBenefit") : t("lessTax"),
        eur2(results.monthlyTaxBenefit),
      ],
      [t("cashflowAfterTax"), eur(results.monthlyCashflowAfterTax)],
    ],
    y,
  )
  y = addSection(
    doc,
    numbered(6, t("taxCalculation")),
    [
      [t("afaRate"), pct(state.rent.depreciationRatePercent)],
      [t("buildingShare"), pct(state.rent.buildingSharePercent)],
      [t("afaBasis"), eur(results.afaBasis)],
      [t("annualAfa"), eur(results.annualAfa)],
      [t("monthlyAfa"), eur2(results.monthlyAfaDisplay)],
      [t("marginalTaxRate"), pctFromDecimal(results.personalMarginalTaxRate)],
      [t("taxableIncomeMonthly"), eur2(results.monthlyTaxablePropertyIncome)],
      [
        hasTaxBenefit ? t("taxBenefitMonthly") : t("taxMonthly"),
        eur2(results.monthlyTaxBenefit),
      ],
    ],
    y,
  )

  if (results.annualRows.length === 0) return

  y = addSection(
    doc,
    numbered(7, t("kpiSummary", { years: results.annualRows.length })),
    [
      [t("cashflowAllYears"), eur(results.totalOperatingCfAfterTax)],
      [t("assumedSale"), eur(results.exitNetSaleProceeds)],
      [t("totalInclSale"), eur(results.totalNetCfAfterTax)],
      [t("totalEquityInvested"), eur(results.totalEquityInvested)],
      [t("finalEquityKpi"), eur(results.finalEquityKpi)],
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
  const y = addHeader(
    doc,
    pdfT()("title"),
    reportDate(),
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
