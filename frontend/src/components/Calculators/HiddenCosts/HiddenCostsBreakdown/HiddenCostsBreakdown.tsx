/**
 * Hidden Costs Breakdown
 * Line-by-line purchase cost breakdown as hairline rows, shared by the
 * calculator and the public shared-calculation page.
 */

import { formatEur } from "@/common/utils"
import { type IResultRow, ResultRows } from "../../common/CalculatorLayout"
import type { ICostBreakdown } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  costs: ICostBreakdown
  /** Grunderwerbsteuer rate of the property's state, in percent. */
  transferTaxRate?: number
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "€12,000 (3.0%)": amount with its share of the price. */
function withShare(amount: number, price: number) {
  return (
    <>
      {formatEur(amount)}
      <span className="ml-2 text-xs text-muted-foreground">
        ({((amount / price) * 100).toFixed(1)}%)
      </span>
    </>
  )
}

/** The rows of the breakdown, in reading order. */
function buildRows(costs: ICostBreakdown, transferTaxRate?: number) {
  const price = costs.propertyPrice
  const rows: IResultRow[] = [
    { label: "Property price", value: formatEur(price) },
    {
      label:
        transferTaxRate === undefined
          ? "Transfer tax"
          : `Transfer tax (${transferTaxRate}%)`,
      hint: "Grunderwerbsteuer, set by the state",
      value: withShare(costs.transferTax, price),
    },
    {
      label: "Notary fee",
      hint: "Required for every property purchase",
      value: withShare(costs.notaryFee, price),
    },
    {
      label: "Land registry fee",
      hint: "Grundbucheintragung",
      value: withShare(costs.landRegistryFee, price),
    },
  ]
  if (costs.agentCommission > 0) {
    rows.push({
      label: "Agent commission",
      hint: "Buyer's share of the Maklergebühr",
      value: withShare(costs.agentCommission, price),
    })
  }
  if (costs.renovationEstimate > 0) {
    rows.push({
      label: "Renovation estimate",
      value: withShare(costs.renovationEstimate, price),
    })
  }
  if (costs.movingCosts > 0) {
    rows.push({ label: "Moving costs", value: formatEur(costs.movingCosts) })
  }
  rows.push(
    {
      label: "Total additional costs",
      value: withShare(costs.totalAdditionalCosts, price),
      strong: true,
    },
    {
      label: "Total cost of ownership",
      value: formatEur(costs.totalCostOfOwnership),
      strong: true,
    },
  )
  return rows
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Full hidden cost breakdown with totals. */
function HiddenCostsBreakdown(props: Readonly<IProps>) {
  const { costs, transferTaxRate } = props
  return (
    <ResultRows
      rows={buildRows(costs, transferTaxRate)}
      className="[&>div:last-child]:border-b-0 [&>div:last-child]:text-base"
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HiddenCostsBreakdown }
