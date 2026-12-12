/**
 * PDF generation utility for Hidden Costs Calculator reports
 * Uses jsPDF + jspdf-autotable for branded report output
 */

import i18next from "i18next"

import {
  EUR_FORMATTER_0,
  formatRate,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
import {
  addFooter,
  addHeader,
  addHighlight,
  addSection,
  createPdfDocument,
  numbered,
  reportDate,
  toPdfText,
} from "../common/PdfHelpers"

/******************************************************************************
                              Types
******************************************************************************/

interface CostBreakdown {
  propertyPrice: number
  transferTax: number
  notaryFee: number
  landRegistryFee: number
  agentCommission: number
  renovationEstimate: number
  movingCosts: number
  totalAdditionalCosts: number
  totalCostOfOwnership: number
  additionalCostPercentage: number
}

interface HiddenCostsInputs {
  state: string
  stateName: string
  propertyType: string
  propertyTypeLabel: string
  renovationLevel: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Money in the app format, made safe for the PDF fonts. */
const EUR = {
  format: (amount: number) => toPdfText(EUR_FORMATTER_0.format(amount)),
}

/** Renovation share of the price per level, in percent. */
const RENOVATION_RATES = { light: 3, medium: 8, full: 15 } as const

/******************************************************************************
                              Functions
******************************************************************************/

function renovationLabel(level: string): string {
  const t = i18next.getFixedT(null, "calculators", "hiddenCosts.pdf")
  if (level in RENOVATION_RATES) {
    const key = level as keyof typeof RENOVATION_RATES
    return t(`renovationLevels.${key}`, {
      rate: formatRate(RENOVATION_RATES[key]),
    })
  }
  return t("renovationLevels.none")
}

/******************************************************************************
                              Export
******************************************************************************/

/** Generate and download a branded PDF hidden costs report. */
export async function generateHiddenCostsPdf(
  costs: CostBreakdown,
  inputs: Readonly<HiddenCostsInputs>,
): Promise<void> {
  const t = i18next.getFixedT(null, "calculators", "hiddenCosts.pdf")
  const doc = await createPdfDocument()
  const percent = PERCENT_FORMATTER.format(costs.additionalCostPercentage / 100)

  let y = addHeader(doc, t("title"), reportDate())

  y = addHighlight(
    doc,
    {
      label: t("totalOwnership"),
      value: EUR.format(costs.totalCostOfOwnership),
      aside: [
        t("additionalCostsShare", { percent }),
        EUR.format(costs.totalAdditionalCosts),
      ],
    },
    y,
  )

  y = addSection(
    doc,
    numbered(1, t("propertyDetails")),
    [
      [t("purchasePrice"), EUR.format(costs.propertyPrice)],
      [t("state"), inputs.stateName],
      [t("propertyType"), inputs.propertyTypeLabel],
      [t("renovationLevel"), renovationLabel(inputs.renovationLevel)],
    ],
    y,
  )

  const rows: [string, string][] = [
    [t("transferTax"), EUR.format(costs.transferTax)],
    [t("notary"), EUR.format(costs.notaryFee)],
    [t("landRegistry"), EUR.format(costs.landRegistryFee)],
  ]
  if (costs.agentCommission > 0) {
    rows.push([t("agent"), EUR.format(costs.agentCommission)])
  }
  if (costs.renovationEstimate > 0) {
    rows.push([t("renovation"), EUR.format(costs.renovationEstimate)])
  }
  if (costs.movingCosts > 0) {
    rows.push([t("moving"), EUR.format(costs.movingCosts)])
  }
  y = addSection(doc, numbered(2, t("costBreakdown")), rows, y)

  addSection(
    doc,
    numbered(3, t("summary")),
    [
      [t("purchasePrice"), EUR.format(costs.propertyPrice)],
      [t("totalAdditional"), EUR.format(costs.totalAdditionalCosts)],
      [t("additionalPercentage"), percent],
      [t("totalOwnership"), EUR.format(costs.totalCostOfOwnership)],
    ],
    y,
  )

  addFooter(doc)
  doc.save(`hidden-costs-report-${Date.now()}.pdf`)
}
