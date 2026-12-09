/**
 * Additional Costs
 * Renovation and moving costs, when any were included.
 */

import { Separator } from "@/components/ui/separator"
import { CostLineItem } from "./CostLineItem"
import type { ICostBreakdown } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  costs: ICostBreakdown
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Optional renovation / moving section. */
function AdditionalCosts(props: Readonly<IProps>) {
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

/******************************************************************************
                              Export
******************************************************************************/

export { AdditionalCosts }
