/**
 * Shared Ownership Comparison Page
 * Public read-only view of a saved GmbH vs. private ownership comparison —
 * no auth required. The calculator is behind the advanced-calculators flag,
 * so its shared results are hidden too while the flag is off.
 */

import { createFileRoute } from "@tanstack/react-router"

import { FEATURES } from "@/common/constants/features"
import { formatEur } from "@/common/utils"
import { isValidShareId } from "@/common/utils/shareLinks"
import { OwnershipComparisonChart } from "@/components/Calculators/OwnershipComparison/OwnershipComparisonChart"
import { OwnershipComparisonHeadline } from "@/components/Calculators/OwnershipComparison/OwnershipComparisonHeadline"
import { OwnershipComparisonTable } from "@/components/Calculators/OwnershipComparison/OwnershipComparisonTable"
import {
  getSharedStatus,
  SharedFieldGrid,
  SharedResultCta,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useOwnershipComparisonByShareId } from "@/hooks/queries/useCalculatorQueries"
import type { OwnershipComparisonSaved } from "@/models/ownershipComparison"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/ownership/$shareId")({
  component: SharedOwnershipPage,
  head: () => ({
    meta: [{ title: "Shared GmbH vs. Private Comparison - HeimPath" }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const KIND_LABEL = "ownership comparison"
const TITLE_FALLBACK = "GmbH vs. Private Ownership Comparison"

/******************************************************************************
                              Functions
******************************************************************************/

/** Read-only input fields of a saved comparison. */
function buildInputFields(c: OwnershipComparisonSaved) {
  return [
    { label: "Properties", value: String(c.numProperties) },
    { label: "Total Property Value", value: formatEur(c.totalPropertyValue) },
    { label: "Annual Rental Income", value: formatEur(c.annualRentalIncome) },
    {
      label: "Personal Marginal Tax Rate",
      value: `${c.personalMarginalTaxRate}%`,
    },
    { label: "Annual Appreciation", value: `${c.annualAppreciation}%` },
    { label: "Holding Period", value: `${c.holdingPeriod} years` },
  ]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Loads and renders the shared comparison (flag on only). */
function SharedOwnershipContent() {
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const { data, isLoading } = useOwnershipComparisonByShareId(
    isValidId ? shareId : "",
  )
  const status = getSharedStatus({ isValidId, isLoading, hasData: !!data })

  return (
    <SharedResultPage
      status={status}
      title={data?.name || TITLE_FALLBACK}
      kindLabel={KIND_LABEL}
      createdAt={data?.createdAt}
      disclaimerVariant="tax"
      cta={
        <SharedResultCta
          heading="Compare ownership structures on HeimPath"
          description="Model GmbH vs. private ownership for your own portfolio and save the results."
          calculatorTab="ownership"
        />
      }
    >
      {data && (
        <>
          <SharedFieldGrid title="Inputs" fields={buildInputFields(data)} />
          <Card>
            <CardContent className="pt-6">
              <OwnershipComparisonHeadline results={data.results} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Year-by-Year Projections</CardTitle>
              <CardDescription>
                Cumulative net income comparison over the holding period
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <OwnershipComparisonChart results={data.results} />
              <OwnershipComparisonTable results={data.results} />
            </CardContent>
          </Card>
        </>
      )}
    </SharedResultPage>
  )
}

/** Default component. Shared ownership comparison page. */
function SharedOwnershipPage() {
  if (!FEATURES.advancedCalculators) {
    return (
      <SharedResultPage
        status="unavailable"
        title={TITLE_FALLBACK}
        kindLabel={KIND_LABEL}
        disclaimerVariant="tax"
        cta={
          <SharedResultCta
            heading="Explore HeimPath's property calculators"
            description="Work out buying costs, evaluate a property and check your mortgage eligibility."
          />
        }
      />
    )
  }

  return <SharedOwnershipContent />
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedOwnershipPage
