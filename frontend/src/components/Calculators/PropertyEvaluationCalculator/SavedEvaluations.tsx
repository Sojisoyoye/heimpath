/**
 * Saved Evaluations
 * The user's saved property evaluations: load, delete and opt-in sharing.
 */

import { Loader2, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn, formatMoney } from "@/common/utils"
import { formatNumber } from "@/common/utils/formatters"
import { Button } from "@/components/ui/button"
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
  const { t } = useTranslation(["evaluate", "calculators"])

  return (
    <section className="mt-14 border-t pt-6">
      <h2 className="text-lg font-semibold tracking-tight">
        {t("evaluate:result.saved.heading")}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {t("evaluate:result.saved.description")}
      </p>
      <ul className="mt-4 border-t">
        {evaluations.map((ev) => {
          const label = ev.name || t("evaluate:result.saved.unnamed")
          return (
            <li key={ev.id} className="space-y-3 border-b py-3">
              <div className="flex w-full items-center justify-between gap-2">
                <button
                  type="button"
                  className="min-w-0 flex-1 cursor-pointer text-left hover:text-muted-foreground"
                  disabled={!!loadingId}
                  onClick={() => onLoad(ev.id)}
                >
                  <p className="truncate text-sm font-medium">{label}</p>
                  <p className="tabular-nums flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatMoney(ev.purchasePrice)}</span>
                    <span
                      className={cn(
                        Math.round(ev.cashflowAfterTax) < 0 &&
                          "text-destructive",
                      )}
                    >
                      {t("evaluate:result.saved.perMonth", {
                        amount: formatMoney(ev.cashflowAfterTax, {
                          signed: true,
                        }),
                      })}
                    </span>
                    <span>
                      {t("evaluate:result.saved.yield", {
                        value: formatNumber(ev.grossRentalYield, 1),
                      })}
                    </span>
                  </p>
                </button>
                {loadingId === ev.id ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => onDelete(ev.id)}
                    aria-label={t("calculators:common.deleteItem", { label })}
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
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedEvaluations }
