/**
 * PDF generation utility for Hidden Costs Calculator reports
 * Uses jsPDF + jspdf-autotable for branded report output
 */

import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import {
  addFooter,
  addHeader,
  addHighlight,
  addSection,
  createPdfDocument,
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

const RENOVATION_LABELS: Record<string, string> = {
  none: "None",
  light: "Light (3%)",
  medium: "Medium (8%)",
  full: "Full (15%)",
}

/******************************************************************************
                              Export
******************************************************************************/

/** Generate and download a branded PDF hidden costs report. */
export async function generateHiddenCostsPdf(
  costs: CostBreakdown,
  inputs: Readonly<HiddenCostsInputs>,
): Promise<void> {
  const doc = await createPdfDocument()
  const date = new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })

  let y = addHeader(doc, "Hidden Costs Calculator Report", date)

  y = addHighlight(
    doc,
    {
      label: "Total Cost of Ownership",
      value: EUR.format(costs.totalCostOfOwnership),
      aside: [
        `Additional Costs: ${costs.additionalCostPercentage.toFixed(1)}%`,
        EUR.format(costs.totalAdditionalCosts),
      ],
    },
    y,
  )

  y = addSection(
    doc,
    "1. Property Details",
    [
      ["Purchase Price", EUR.format(costs.propertyPrice)],
      ["State (Bundesland)", inputs.stateName],
      ["Property Type", inputs.propertyTypeLabel],
      ["Renovation Level", RENOVATION_LABELS[inputs.renovationLevel] ?? "None"],
    ],
    y,
  )

  const rows: [string, string][] = [
    [
      "Property Transfer Tax (Grunderwerbsteuer)",
      EUR.format(costs.transferTax),
    ],
    ["Notary Fees (Notarkosten)", EUR.format(costs.notaryFee)],
    [
      "Land Registry Fee (Grundbuchgebühren)",
      EUR.format(costs.landRegistryFee),
    ],
  ]
  if (costs.agentCommission > 0) {
    rows.push([
      "Agent Commission (Maklerprovision)",
      EUR.format(costs.agentCommission),
    ])
  }
  if (costs.renovationEstimate > 0) {
    rows.push(["Renovation Estimate", EUR.format(costs.renovationEstimate)])
  }
  if (costs.movingCosts > 0) {
    rows.push(["Moving Costs", EUR.format(costs.movingCosts)])
  }
  y = addSection(doc, "2. Cost Breakdown", rows, y)

  addSection(
    doc,
    "3. Summary",
    [
      ["Purchase Price", EUR.format(costs.propertyPrice)],
      ["Total Additional Costs", EUR.format(costs.totalAdditionalCosts)],
      [
        "Additional Cost Percentage",
        `${costs.additionalCostPercentage.toFixed(1)}%`,
      ],
      ["Total Cost of Ownership", EUR.format(costs.totalCostOfOwnership)],
    ],
    y,
  )

  addFooter(doc)
  doc.save(`hidden-costs-report-${Date.now()}.pdf`)
}
