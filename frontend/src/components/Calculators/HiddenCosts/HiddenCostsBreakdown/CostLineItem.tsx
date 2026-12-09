/**
 * Cost Line Item
 * One labelled amount in the cost breakdown, with optional share of price.
 */

import { Info } from "lucide-react"

import { cn, formatEur } from "@/common/utils"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  label: string
  amount: number
  percentage?: number
  highlight?: boolean
  info?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Label, amount and percentage row. */
function CostLineItem(props: Readonly<IProps>) {
  const { label, amount, percentage, highlight, info } = props

  return (
    <div
      className={cn(
        "flex items-center justify-between py-2",
        highlight && "text-lg font-semibold",
      )}
    >
      <div className="flex items-center gap-2">
        <span>{label}</span>
        {info && (
          <span className="text-xs text-muted-foreground" title={info}>
            <Info aria-hidden="true" className="h-3 w-3" />
            <span className="sr-only">{info}</span>
          </span>
        )}
      </div>
      <div className="text-right">
        <span className={cn(highlight && "text-blue-600")}>
          {formatEur(amount)}
        </span>
        {percentage !== undefined && (
          <span className="ml-2 text-xs text-muted-foreground">
            ({percentage.toFixed(1)}%)
          </span>
        )}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CostLineItem }
