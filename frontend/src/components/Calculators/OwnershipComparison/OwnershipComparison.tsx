/**
 * Ownership Comparison (GmbH vs. Private)
 * Main orchestrator: manages state, mutations, and layout
 */

import { Scale } from "lucide-react"
import { useState } from "react"
import { cn } from "@/common/utils"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  useCalculateOwnershipComparison,
  useDeleteOwnershipComparison,
  useSaveOwnershipComparison,
} from "@/hooks/mutations/useCalculatorMutations"
import { useUserOwnershipComparisons } from "@/hooks/queries/useCalculatorQueries"
import useCustomToast from "@/hooks/useCustomToast"
import type {
  OwnershipComparisonInput,
  OwnershipComparisonResult,
  OwnershipComparisonSaved,
} from "@/models/ownershipComparison"
import { CalculatorService } from "@/services/CalculatorService"
import { handleError } from "@/utils"
import { SavedLinkNote, useSavedFromLink } from "../common/useSavedFromLink"
import { EducationalSection } from "./EducationalSection"
import { OwnershipComparisonChart } from "./OwnershipComparisonChart"
import { OwnershipComparisonForm } from "./OwnershipComparisonForm"
import { OwnershipComparisonResults } from "./OwnershipComparisonResults"
import { OwnershipComparisonTable } from "./OwnershipComparisonTable"

interface IProps {
  className?: string
  /** Saved comparison to open on mount (?saved=<id>). */
  savedId?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** The inputs a saved comparison was calculated from. */
function inputsFromSaved(
  saved: OwnershipComparisonSaved,
): OwnershipComparisonInput {
  return {
    numProperties: saved.numProperties,
    annualRentalIncome: saved.annualRentalIncome,
    personalMarginalTaxRate: saved.personalMarginalTaxRate,
    annualAppreciation: saved.annualAppreciation,
    holdingPeriod: saved.holdingPeriod,
    totalPropertyValue: saved.totalPropertyValue,
    buildingSharePercent: saved.buildingSharePercent,
    afaRatePercent: saved.afaRatePercent,
    annualRentIncreasePercent: saved.annualRentIncreasePercent,
    gewerbesteuerHebesatz: saved.gewerbesteuerHebesatz,
    gmbhSetupCost: saved.gmbhSetupCost,
    annualAccountingCost: saved.annualAccountingCost,
    // Kept in the results; older comparisons fall back to the form defaults
    exitStructure: saved.results.exitStructure,
    extendedTradeTaxReduction: saved.results.extendedTradeTaxReduction,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipComparison(props: Readonly<IProps>) {
  const { className, savedId } = props

  const [results, setResults] = useState<OwnershipComparisonResult | null>(null)
  const [lastInputs, setLastInputs] = useState<OwnershipComparisonInput | null>(
    null,
  )
  // The comparison saved from the current results, for opt-in sharing
  const [saved, setSaved] = useState<{
    id: string
    shareId: string | null
    results: OwnershipComparisonResult
  } | null>(null)

  // Inputs of the comparison opened from a link; the form starts from them
  const [linkedInputs, setLinkedInputs] =
    useState<OwnershipComparisonInput | null>(null)

  const { showSuccessToast, showErrorToast } = useCustomToast()
  const calculateMutation = useCalculateOwnershipComparison()
  const saveMutation = useSaveOwnershipComparison()
  const deleteMutation = useDeleteOwnershipComparison()
  const { data: savedComparisons } = useUserOwnershipComparisons()

  // Opened from a link (e.g. the "saved" notification): show that record.
  const savedLinkStatus = useSavedFromLink(
    savedId,
    CalculatorService.getOwnershipComparison,
    (record) => {
      const inputs = inputsFromSaved(record)
      setLinkedInputs(inputs)
      setLastInputs(inputs)
      setResults(record.results)
      setSaved({
        id: record.id,
        shareId: record.shareId,
        results: record.results,
      })
    },
  )

  const handleCalculate = (inputs: OwnershipComparisonInput) => {
    setLastInputs(inputs)
    calculateMutation.mutate(inputs, {
      onSuccess: (data) => setResults(data),
      onError: handleError.bind(showErrorToast),
    })
  }

  const handleSave = (name: string) => {
    if (!lastInputs) return
    saveMutation.mutate(
      { ...lastInputs, name: name || undefined },
      {
        onSuccess: (record) => {
          showSuccessToast("Ownership comparison saved")
          if (results) {
            setSaved({ id: record.id, shareId: record.shareId, results })
          }
        },
        onError: handleError.bind(showErrorToast),
      },
    )
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => showSuccessToast("Comparison deleted"),
      onError: handleError.bind(showErrorToast),
    })
  }

  return (
    <div className={cn("space-y-6", className)}>
      <SavedLinkNote status={savedLinkStatus} />
      {/* minmax(0,1fr) columns: a grid item's min-width is its content by
          default, so the wide breakdown table pushed both cards past 390px. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        {/* Input Form */}
        <OwnershipComparisonForm
          // Remount with the saved numbers once they have loaded
          key={linkedInputs ? "saved" : "new"}
          initialValues={linkedInputs ?? undefined}
          onCalculate={handleCalculate}
          isCalculating={calculateMutation.isPending}
        />

        {/* Results */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5" />
              Comparison Results
            </CardTitle>
            <CardDescription>
              GmbH vs. private ownership analysis
            </CardDescription>
          </CardHeader>
          <CardContent>
            {results ? (
              <OwnershipComparisonResults
                results={results}
                onSave={handleSave}
                isSaving={saveMutation.isPending}
                savedRecord={saved?.results === results ? saved : null}
                savedComparisons={savedComparisons?.data ?? []}
                onDelete={handleDelete}
                isDeleting={deleteMutation.isPending}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Scale className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Enter property details and select Compare ownership structures
                  to see the results
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Chart & Table */}
      {results && (
        <Card>
          <CardHeader>
            <CardTitle>Year-by-Year Projections</CardTitle>
            <CardDescription>
              Cumulative net income comparison over the holding period
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <OwnershipComparisonChart results={results} />
            <OwnershipComparisonTable results={results} />
          </CardContent>
        </Card>
      )}

      {/* Educational Section */}
      <EducationalSection />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipComparison }
