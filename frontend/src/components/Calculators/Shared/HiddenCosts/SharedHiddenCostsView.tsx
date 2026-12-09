/**
 * Shared Hidden Costs View
 * Inputs and cost breakdown of a shared hidden cost calculation.
 */

import { Card, CardContent } from "@/components/ui/card"
import type { HiddenCostCalculationPublic } from "@/models/calculator"
import { HiddenCostsBreakdown } from "../../HiddenCosts/HiddenCostsBreakdown"
import { SharedFieldGrid } from "../SharedFieldGrid"
import {
  buildHiddenCostsFields,
  sharedTransferTaxRate,
} from "./hiddenCostsFields"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  calc: HiddenCostCalculationPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only calculation details. */
function SharedHiddenCostsView(props: Readonly<IProps>) {
  const { calc } = props

  return (
    <>
      <SharedFieldGrid title="Inputs" fields={buildHiddenCostsFields(calc)} />
      <Card>
        <CardContent className="pt-6">
          <HiddenCostsBreakdown
            costs={calc}
            transferTaxRate={sharedTransferTaxRate(calc)}
          />
        </CardContent>
      </Card>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedHiddenCostsView }
