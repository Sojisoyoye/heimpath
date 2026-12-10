/**
 * Import Summary Note
 * What a listing import filled in, plus listing facts worth checking.
 */

import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import type { ListingExtraction } from "@/models/propertyEvaluation"
import type { ListingField } from "../applyListing"

export interface ImportSummary {
  filled: ListingField[]
  estimatedHausgeldSplit: boolean
  extraction: ListingExtraction
}

interface IProps {
  summary: ImportSummary
  onDismiss: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. A quiet note under the step title. */
function ImportSummaryNote(props: IProps) {
  const { summary, onDismiss } = props
  const { t } = useTranslation("evaluate")
  const { extraction: x } = summary
  const facts = [
    x.isLeasehold && t("import.summary.leasehold"),
    x.energyClass && t("import.summary.energyClass", { value: x.energyClass }),
    x.yearBuilt && t("import.summary.yearBuilt", { year: x.yearBuilt }),
    x.isRented && t("import.summary.rented"),
    // AI notes about the listing, from the API
    ...x.notes,
  ].filter(Boolean) as string[]
  const filled = summary.filled
    .map((field) => t(`import.fields.${field}`))
    .join(", ")

  return (
    <div
      className="flex items-start justify-between gap-3 border-l-2 border-foreground py-1 pl-4 text-sm"
      data-testid="import-summary"
    >
      <div className="min-w-0 space-y-1">
        <p className="font-medium">
          {summary.filled.length > 0
            ? t("import.summary.filled", { fields: filled })
            : t("import.summary.nothingFilled")}
        </p>
        {summary.estimatedHausgeldSplit && (
          <p className="text-muted-foreground">
            {t("import.summary.estimatedSplit")}
          </p>
        )}
        {facts.length > 0 && (
          <ul className="list-disc pl-5 text-muted-foreground">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        )}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="shrink-0"
        onClick={onDismiss}
      >
        {t("import.summary.dismiss")}
      </Button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ImportSummaryNote }
