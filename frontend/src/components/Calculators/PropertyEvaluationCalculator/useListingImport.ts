/**
 * "Fill in from a listing": apply the extracted numbers, keep a summary of
 * what was filled, and remember the listing for the exposé email.
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"

import { useCustomToast } from "@/hooks"
import type { ListingExtraction } from "@/models/propertyEvaluation"
import { applyListingToState } from "./applyListing"
import type { ImportSummary } from "./inputs/ImportSummaryNote"
import type { PropertyEvaluationState } from "./types"

/** Listing import state and handler. */
function useListingImport(
  state: PropertyEvaluationState,
  setStateUntracked: (next: PropertyEvaluationState) => void,
) {
  const { t } = useTranslation("evaluate")
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null)
  const [listing, setListing] = useState({ url: "", agentName: "", key: 0 })

  const handleImported = (
    extraction: ListingExtraction,
    listingUrl: string,
  ) => {
    const applied = applyListingToState(state, extraction)
    setStateUntracked(applied.state)
    setImportSummary({
      filled: applied.filled,
      estimatedHausgeldSplit: applied.estimatedHausgeldSplit,
      extraction,
    })
    setListing((prev) => ({
      url: listingUrl || extraction.listingId || "",
      agentName: extraction.agentName ?? "",
      key: prev.key + 1,
    }))
    if (applied.filled.length > 0) {
      showSuccessToast(
        t("import.filledToast", { count: applied.filled.length }),
      )
    } else {
      showErrorToast(t("import.nothingToast"))
    }
  }

  return {
    importSummary,
    dismissImport: () => setImportSummary(null),
    listing,
    handleImported,
  }
}

export { useListingImport }
