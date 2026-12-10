/**
 * Import Summary Note
 * What a listing import filled in, plus listing facts worth checking.
 */

import { Button } from "@/components/ui/button"
import type { ListingExtraction } from "@/models/propertyEvaluation"

export interface ImportSummary {
  filled: string[]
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
  const { extraction: x } = summary
  const facts = [
    x.isLeasehold &&
      "Erbbaurecht (leasehold land) — check ground rent and remaining term",
    x.energyClass && `Energy class ${x.energyClass}`,
    x.yearBuilt && `Built ${x.yearBuilt}`,
    x.isRented && "Currently rented — ask for the lease",
    ...x.notes,
  ].filter(Boolean) as string[]

  return (
    <div
      className="flex items-start justify-between gap-3 border-l-2 border-foreground py-1 pl-4 text-sm"
      data-testid="import-summary"
    >
      <div className="min-w-0 space-y-1">
        <p className="font-medium">
          {summary.filled.length > 0
            ? `Filled from the listing: ${summary.filled.join(", ")}. Please check these values.`
            : "The listing didn't state any numbers we could use."}
        </p>
        {summary.estimatedHausgeldSplit && (
          <p className="text-muted-foreground">
            The listing only gave total Hausgeld, so we assumed 60% is allocable
            to a tenant. Adjust it once you have the Hausgeldabrechnung.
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
        Dismiss
      </Button>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ImportSummaryNote }
