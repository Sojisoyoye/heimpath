/**
 * Try Calculator Button
 * Opens the public cost calculator, prefilled with the shared inputs.
 */

import { Link } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"
import type { HiddenCostCalculationPublic } from "@/models/calculator"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  calc?: HiddenCostCalculationPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Link to /tools/property-cost-calculator. */
function TryCalculatorButton(props: Readonly<IProps>) {
  const { calc } = props
  const search = calc
    ? {
        propertyPrice: calc.propertyPrice,
        state: calc.stateCode,
        propertyType: calc.propertyType,
        includeAgent: calc.includeAgent,
      }
    : {}

  return (
    <Button variant="outline" asChild>
      <Link to="/tools/property-cost-calculator" search={search}>
        Try these numbers yourself
      </Link>
    </Button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TryCalculatorButton }
