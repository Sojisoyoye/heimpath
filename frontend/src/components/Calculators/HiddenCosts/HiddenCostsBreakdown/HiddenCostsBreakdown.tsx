/**
 * Hidden Costs Breakdown
 * Line-by-line purchase cost breakdown as hairline rows, shared by the
 * calculator and the public shared-calculation page.
 */

import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { formatRate, PERCENT_FORMATTER } from "@/common/utils/formatters"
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
        ({PERCENT_FORMATTER.format(amount / price)})
      </span>
    </>
  )
}

/** The rows of the breakdown, in reading order. */
function buildRows(
  t: TFunction<"calculators">,
  costs: ICostBreakdown,
  transferTaxRate?: number,
) {
  const price = costs.propertyPrice
  const rows: IResultRow[] = [
    {
      label: t("hiddenCosts.breakdown.propertyPrice"),
      value: formatEur(price),
    },
    {
      label:
        transferTaxRate === undefined
          ? t("hiddenCosts.breakdown.transferTax")
          : t("hiddenCosts.breakdown.transferTaxWithRate", {
              rate: formatRate(transferTaxRate),
            }),
      hint: t("hiddenCosts.breakdown.transferTaxHint"),
      value: withShare(costs.transferTax, price),
    },
    {
      label: t("hiddenCosts.breakdown.notary"),
      hint: t("hiddenCosts.breakdown.notaryHint"),
      value: withShare(costs.notaryFee, price),
    },
    {
      label: t("hiddenCosts.breakdown.landRegistry"),
      hint: t("hiddenCosts.breakdown.landRegistryHint"),
      value: withShare(costs.landRegistryFee, price),
    },
  ]
  if (costs.agentCommission > 0) {
    rows.push({
      label: t("hiddenCosts.breakdown.agent"),
      hint: t("hiddenCosts.breakdown.agentHint"),
      value: withShare(costs.agentCommission, price),
    })
  }
  if (costs.renovationEstimate > 0) {
    rows.push({
      label: t("hiddenCosts.breakdown.renovation"),
      value: withShare(costs.renovationEstimate, price),
    })
  }
  if (costs.movingCosts > 0) {
    rows.push({
      label: t("hiddenCosts.breakdown.moving"),
      value: formatEur(costs.movingCosts),
    })
  }
  rows.push(
    {
      label: t("hiddenCosts.breakdown.totalAdditional"),
      value: withShare(costs.totalAdditionalCosts, price),
      strong: true,
    },
    {
      label: t("hiddenCosts.breakdown.totalOwnership"),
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
  const { t } = useTranslation("calculators")
  return (
    <ResultRows
      rows={buildRows(t, costs, transferTaxRate)}
      className="[&>div:last-child]:border-b-0 [&>div:last-child]:text-base"
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HiddenCostsBreakdown }
