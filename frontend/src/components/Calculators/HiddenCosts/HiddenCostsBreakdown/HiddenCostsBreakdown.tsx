/**
 * Hidden Costs Breakdown
 * Line-by-line purchase cost breakdown, shared by the calculator and the
 * public shared-calculation page.
 */

import { formatEur } from "@/common/utils"
import { Separator } from "@/components/ui/separator"
import { AdditionalCosts } from "./AdditionalCosts"
import { CostLineItem } from "./CostLineItem"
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
                              Components
******************************************************************************/

/** Default component. Full hidden cost breakdown with totals. */
function HiddenCostsBreakdown(props: Readonly<IProps>) {
  const { costs, transferTaxRate } = props
  const shareOfPrice = (amount: number) => (amount / costs.propertyPrice) * 100

  return (
    <div className="space-y-4">
      <CostLineItem label="Property Price" amount={costs.propertyPrice} />

      <Separator />

      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">
          Transaction Costs
        </p>
        <CostLineItem
          label={
            transferTaxRate === undefined
              ? "Transfer Tax"
              : `Transfer Tax (${transferTaxRate}%)`
          }
          amount={costs.transferTax}
          percentage={shareOfPrice(costs.transferTax)}
          info="Grunderwerbsteuer (Property Transfer Tax) - varies by state"
        />
        <CostLineItem
          label="Notary Fee"
          amount={costs.notaryFee}
          percentage={shareOfPrice(costs.notaryFee)}
          info="Required for all property transactions"
        />
        <CostLineItem
          label="Land Registry Fee"
          amount={costs.landRegistryFee}
          percentage={shareOfPrice(costs.landRegistryFee)}
          info="Grundbucheintragung (Land Registry Registration)"
        />
        {costs.agentCommission > 0 && (
          <CostLineItem
            label="Agent Commission"
            amount={costs.agentCommission}
            percentage={shareOfPrice(costs.agentCommission)}
            info="Buyer's share of Maklergebühr (agent commission)"
          />
        )}
      </div>

      <AdditionalCosts costs={costs} />

      <Separator />

      <CostLineItem
        label="Total Additional Costs"
        amount={costs.totalAdditionalCosts}
        percentage={costs.additionalCostPercentage}
        highlight
      />

      <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-950/30">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">Total Cost of Ownership</span>
          <span className="text-2xl font-bold text-blue-600">
            {formatEur(costs.totalCostOfOwnership)}
          </span>
        </div>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HiddenCostsBreakdown }
