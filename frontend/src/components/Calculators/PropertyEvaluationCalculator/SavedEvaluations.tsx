/**
 * Saved Evaluations
 * The user's saved property evaluations: load, delete and opt-in sharing.
 */

import { Loader2, Trash2 } from "lucide-react"

import { formatEur } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { PropertyEvaluationSummary } from "@/models/propertyEvaluation"
import { ShareLinkControl } from "../common/ShareLink"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  evaluations: PropertyEvaluationSummary[]
  onDelete: (id: string) => void
  onLoad: (id: string) => void
  loadingId: string | null
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved evaluations list. */
function SavedEvaluations(props: Readonly<IProps>) {
  const { evaluations, onDelete, onLoad, loadingId } = props

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Saved Evaluations</CardTitle>
        <CardDescription>
          Click an evaluation to load it into the calculator
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {evaluations.map((ev) => {
            const label = ev.name || "Unnamed evaluation"
            return (
              <li
                key={ev.id}
                className="space-y-3 rounded-lg border p-3 transition-colors hover:bg-accent"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <button
                    type="button"
                    className="min-w-0 flex-1 cursor-pointer text-left"
                    disabled={!!loadingId}
                    onClick={() => onLoad(ev.id)}
                  >
                    <p className="truncate text-sm font-medium">{label}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{formatEur(ev.purchasePrice)}</span>
                      <span
                        className={
                          ev.isPositiveCashflow
                            ? "text-green-600"
                            : "text-red-600"
                        }
                      >
                        {formatEur(ev.cashflowAfterTax)}/mo
                      </span>
                      <span>{ev.grossRentalYield.toFixed(1)}% yield</span>
                    </div>
                  </button>
                  {loadingId === ev.id ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => onDelete(ev.id)}
                      aria-label={`Delete ${label}`}
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <ShareLinkControl
                  kind="evaluation"
                  recordId={ev.id}
                  shareId={ev.shareId}
                />
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedEvaluations }
