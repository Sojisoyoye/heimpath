/**
 * Shared Hidden Cost Calculation Page
 * Public read-only view of a saved hidden cost calculation — no auth required.
 */

import { createFileRoute, Link } from "@tanstack/react-router"

import { GERMAN_STATES, PROPERTY_TYPES } from "@/common/constants"
import { formatEur } from "@/common/utils"
import { isValidShareId } from "@/common/utils/shareLinks"
import { HiddenCostsBreakdown } from "@/components/Calculators/HiddenCosts/HiddenCostsBreakdown"
import {
  getSharedStatus,
  SharedFieldGrid,
  SharedResultCta,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useHiddenCostByShareId } from "@/hooks/queries/useCalculatorQueries"
import type { HiddenCostCalculation } from "@/models/calculator"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/hidden-costs/$shareId")({
  component: SharedHiddenCostsPage,
  head: () => ({
    meta: [{ title: "Shared Hidden Cost Calculation - HeimPath" }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const RENOVATION_LABELS: Record<string, string> = {
  none: "None",
  light: "Light (~3%)",
  medium: "Medium (~8%)",
  full: "Full (~15%)",
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Read-only input fields of a saved calculation. */
function buildInputFields(calc: HiddenCostCalculation) {
  const state = GERMAN_STATES.find((s) => s.code === calc.stateCode)
  const propertyType = PROPERTY_TYPES.find((t) => t.value === calc.propertyType)

  return [
    { label: "Purchase Price", value: formatEur(calc.propertyPrice) },
    { label: "State", value: state?.name ?? calc.stateCode },
    { label: "Property Type", value: propertyType?.label ?? calc.propertyType },
    { label: "Agent Commission", value: calc.includeAgent ? "Yes" : "No" },
    {
      label: "Renovation",
      value: RENOVATION_LABELS[calc.renovationLevel] ?? calc.renovationLevel,
    },
    { label: "Moving Costs", value: calc.includeMoving ? "Yes" : "No" },
  ]
}

/** Transfer tax rate the saved result was calculated with, in percent. */
function transferTaxRate(calc: HiddenCostCalculation): number | undefined {
  if (calc.propertyPrice <= 0) return undefined
  return Number(((calc.transferTax / calc.propertyPrice) * 100).toFixed(2))
}

/******************************************************************************
                              Components
******************************************************************************/

/** Link to the public calculator, prefilled with the shared inputs. */
function TryCalculatorButton(props: { calc?: HiddenCostCalculation }) {
  const { calc } = props

  return (
    <Button variant="outline" asChild>
      <Link
        to="/tools/property-cost-calculator"
        search={
          calc
            ? {
                propertyPrice: calc.propertyPrice,
                state: calc.stateCode,
                propertyType: calc.propertyType,
                includeAgent: calc.includeAgent,
              }
            : {}
        }
      >
        Try these numbers yourself
      </Link>
    </Button>
  )
}

/** Default component. Shared hidden cost calculation page. */
function SharedHiddenCostsPage() {
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const { data, isLoading } = useHiddenCostByShareId(isValidId ? shareId : "")
  const status = getSharedStatus({ isValidId, isLoading, hasData: !!data })

  return (
    <SharedResultPage
      status={status}
      title={data?.name || "Hidden Cost Calculation"}
      kindLabel="hidden cost calculation"
      createdAt={data?.createdAt}
      disclaimerVariant="tax"
      cta={
        <SharedResultCta
          heading="Calculate your own buying costs on HeimPath"
          description="See transfer tax, notary and agent fees for any German state, and save your results."
          calculatorTab="costs"
          extraAction={<TryCalculatorButton calc={data} />}
        />
      }
    >
      {data && (
        <>
          <SharedFieldGrid title="Inputs" fields={buildInputFields(data)} />
          <Card>
            <CardContent className="pt-6">
              <HiddenCostsBreakdown
                costs={data}
                transferTaxRate={transferTaxRate(data)}
              />
            </CardContent>
          </Card>
        </>
      )}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedHiddenCostsPage
