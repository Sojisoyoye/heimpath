/**
 * Try Calculator Button
 * Opens the public cost calculator, prefilled with the shared inputs.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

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
  const { t } = useTranslation("calculators")
  const search = calc
    ? {
        propertyPrice: calc.propertyPrice,
        state: calc.stateCode,
        propertyType: calc.propertyType,
        includeAgent: calc.includeAgent,
      }
    : {}

  return (
    <Button variant="link" asChild>
      <Link to="/tools/property-cost-calculator" search={search}>
        {t("hiddenCosts.shared.tryNumbers")}
      </Link>
    </Button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TryCalculatorButton }
