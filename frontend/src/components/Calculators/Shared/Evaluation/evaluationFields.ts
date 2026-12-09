/**
 * Read-only field groups of a shared property evaluation.
 */

import { formatEur } from "@/common/utils"
import {
  formatEur2,
  formatFactor,
  formatPct,
  formatPctFromDecimal,
} from "@/common/utils/formatters"
import type { PropertyEvaluationPublic } from "@/models/propertyEvaluation"
import type { ISharedField } from "../SharedFieldGrid"

/******************************************************************************
                              Types
******************************************************************************/

export interface ISharedFieldGroup {
  title: string
  fields: ISharedField[]
}

/******************************************************************************
                              Functions
******************************************************************************/

/** True when the evaluation has no rent (the owner plans to live in it). */
export function isOwnerOccupied(evaluation: PropertyEvaluationPublic): boolean {
  return (
    evaluation.totalColdRentMonthly === 0 && evaluation.warmRentMonthly === 0
  )
}

/** Field groups of a shared evaluation, all property-level and before tax. */
export function buildEvaluationGroups(
  evaluation: PropertyEvaluationPublic,
): ISharedFieldGroup[] {
  const ownerOccupied = isOwnerOccupied(evaluation)
  const cashflowLabel = ownerOccupied
    ? "Monthly Result (before tax)"
    : "Monthly Cashflow (before tax)"

  const groups: ISharedFieldGroup[] = [
    {
      title: "Purchase",
      fields: [
        { label: "Size", value: `${evaluation.squareMeters} m²` },
        { label: "Purchase Price", value: formatEur(evaluation.purchasePrice) },
        { label: "Price / m²", value: formatEur(evaluation.pricePerM2) },
        {
          label: "Closing Costs",
          value: formatEur(evaluation.totalClosingCosts),
        },
        {
          label: "Total Investment",
          value: formatEur(evaluation.totalInvestment),
        },
      ],
    },
    {
      title: ownerOccupied ? "Running Costs" : "Rent and Running Costs",
      fields: [
        ...(ownerOccupied
          ? []
          : [
              {
                label: "Cold Rent / month",
                value: formatEur2(evaluation.totalColdRentMonthly),
              },
              {
                label: "Warm Rent / month",
                value: formatEur2(evaluation.warmRentMonthly),
              },
            ]),
        {
          label: "Hausgeld / month",
          value: formatEur2(evaluation.totalHausgeldMonthly),
        },
        {
          label: "Non-allocable / month",
          value: formatEur2(evaluation.nonAllocableCostsMonthly),
        },
      ],
    },
    {
      title: "Financing",
      fields: [
        { label: "Loan", value: formatPct(evaluation.loanPercent) },
        {
          label: "Interest Rate",
          value: formatPct(evaluation.interestRatePercent),
        },
        {
          label: "Loan Payment / month",
          value: formatEur2(evaluation.monthlyDebtService),
        },
      ],
    },
    {
      title: "Returns before tax",
      fields: [
        ...(ownerOccupied
          ? []
          : [
              {
                label: "Gross Rental Yield",
                value: formatPctFromDecimal(evaluation.grossRentalYield),
              },
              {
                label: "Price-to-Rent Factor",
                value: formatFactor(evaluation.factorColdRentVsPrice),
              },
            ]),
        {
          label: cashflowLabel,
          value: formatEur2(evaluation.monthlyCashflowPretax),
        },
      ],
    },
  ]
  return groups
}
