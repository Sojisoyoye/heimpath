/**
 * Shared Financing Assessment Page
 * Public read-only view of a saved mortgage eligibility assessment — no auth
 * required.
 */

import { createFileRoute } from "@tanstack/react-router"

import { formatEur } from "@/common/utils"
import { isValidShareId } from "@/common/utils/shareLinks"
import {
  DocumentChecklist,
  LikelihoodBadge,
  LoanEstimates,
  ScoreBreakdown,
  StrengthsAndImprovements,
} from "@/components/Calculators/MortgageEligibilityChecker/AssessmentResultParts"
import {
  EMPLOYMENT_OPTIONS,
  optionLabel,
  RESIDENCY_OPTIONS,
  SCHUFA_OPTIONS,
} from "@/components/Calculators/MortgageEligibilityChecker/assessmentOptions"
import {
  getSharedStatus,
  SharedFieldGrid,
  SharedResultCta,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useFinancingByShareId } from "@/hooks/queries/useCalculatorQueries"
import type { FinancingAssessment } from "@/models/calculator"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/financing/$shareId")({
  component: SharedFinancingPage,
  head: () => ({
    meta: [{ title: "Shared Mortgage Eligibility Assessment - HeimPath" }],
  }),
})

/******************************************************************************
                              Functions
******************************************************************************/

/** Read-only input fields of a saved assessment. */
function buildInputFields(assessment: FinancingAssessment) {
  return [
    {
      label: "Employment",
      value: optionLabel(EMPLOYMENT_OPTIONS, assessment.employmentStatus),
    },
    { label: "Years Employed", value: String(assessment.employmentYears) },
    {
      label: "Monthly Net Income",
      value: formatEur(assessment.monthlyNetIncome),
    },
    { label: "Monthly Debt", value: formatEur(assessment.monthlyDebt) },
    {
      label: "Down Payment",
      value: formatEur(assessment.availableDownPayment),
    },
    {
      label: "SCHUFA Rating",
      value: optionLabel(SCHUFA_OPTIONS, assessment.schufaRating),
    },
    {
      label: "Residency",
      value: optionLabel(RESIDENCY_OPTIONS, assessment.residencyStatus),
    },
  ]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Score, estimates and advice of a saved assessment. */
function AssessmentResultCard(props: { assessment: FinancingAssessment }) {
  const { assessment } = props

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Assessment Results</CardTitle>
          <LikelihoodBadge
            score={assessment.totalScore}
            label={assessment.likelihoodLabel}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <ScoreBreakdown scores={assessment} />
        <Separator />
        <LoanEstimates estimates={assessment} />
        <Separator />
        <StrengthsAndImprovements
          strengths={assessment.strengths}
          improvements={assessment.improvements}
        />
        <Separator />
        <DocumentChecklist items={assessment.documentChecklist} />
      </CardContent>
    </Card>
  )
}

/** Default component. Shared financing assessment page. */
function SharedFinancingPage() {
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const { data, isLoading } = useFinancingByShareId(isValidId ? shareId : "")
  const status = getSharedStatus({ isValidId, isLoading, hasData: !!data })

  return (
    <SharedResultPage
      status={status}
      title={data?.name || "Mortgage Eligibility Assessment"}
      kindLabel="mortgage eligibility assessment"
      createdAt={data?.createdAt}
      disclaimerVariant="financial"
      cta={
        <SharedResultCta
          heading="Check your own mortgage eligibility on HeimPath"
          description="Get a numeric eligibility score, loan estimates and a document checklist for buying in Germany as a foreigner."
          calculatorTab="eligibility"
        />
      }
    >
      {data && (
        <>
          <SharedFieldGrid title="Inputs" fields={buildInputFields(data)} />
          <AssessmentResultCard assessment={data} />
        </>
      )}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedFinancingPage
