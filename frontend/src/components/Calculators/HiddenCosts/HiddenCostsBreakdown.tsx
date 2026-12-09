/**
 * Hidden Costs Breakdown
 * Line-by-line purchase cost breakdown, shared by the calculator and the
 * public shared-calculation page.
 */

import { Info } from "lucide-react"

import { cn } from "@/common/utils"
import { Separator } from "@/components/ui/separator"

/******************************************************************************
                              Types
******************************************************************************/

export interface ICostBreakdown {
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

interface IProps {
  costs: ICostBreakdown
  /** Grunderwerbsteuer rate of the property's state, in percent. */
  transferTaxRate?: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

/******************************************************************************
                              Components
******************************************************************************/

/** Cost line item display. */
function CostLineItem(props: {
  label: string
  amount: number
  percentage?: number
  highlight?: boolean
  info?: string
}) {
  const { label, amount, percentage, highlight, info } = props

  return (
    <div
      className={cn(
        "flex items-center justify-between py-2",
        highlight && "font-semibold text-lg",
      )}
    >
      <div className="flex items-center gap-2">
        <span>{label}</span>
        {info && (
          <span className="text-xs text-muted-foreground" title={info}>
            <Info className="h-3 w-3" />
          </span>
        )}
      </div>
      <div className="text-right">
        <span className={cn(highlight && "text-blue-600")}>
          {CURRENCY_FORMATTER.format(amount)}
        </span>
        {percentage !== undefined && (
          <span className="text-xs text-muted-foreground ml-2">
            ({percentage.toFixed(1)}%)
          </span>
        )}
      </div>
    </div>
  )
}

/** Renovation and moving costs, when any were included. */
function AdditionalCosts(props: { costs: ICostBreakdown }) {
  const { costs } = props
  if (costs.renovationEstimate <= 0 && costs.movingCosts <= 0) return null

  return (
    <>
      <Separator />
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">
          Additional Costs
        </p>
        {costs.renovationEstimate > 0 && (
          <CostLineItem
            label="Renovation Estimate"
            amount={costs.renovationEstimate}
            percentage={(costs.renovationEstimate / costs.propertyPrice) * 100}
          />
        )}
        {costs.movingCosts > 0 && (
          <CostLineItem label="Moving Costs" amount={costs.movingCosts} />
        )}
      </div>
    </>
  )
}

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
            {CURRENCY_FORMATTER.format(costs.totalCostOfOwnership)}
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
