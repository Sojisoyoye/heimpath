/**
 * Saved Comparisons
 * The user's saved ownership comparisons, each with opt-in sharing.
 */

import { Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { formatDate } from "@/common/utils/formatters"
import { Button } from "@/components/ui/button"
import type { OwnershipComparisonSummary } from "@/models/ownershipComparison"
import { ShareLinkControl } from "../common/ShareLink"
import { recommendationText } from "./recommendation"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  comparisons: OwnershipComparisonSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved comparisons list. */
function SavedComparisons(props: Readonly<IProps>) {
  const { comparisons, onDelete, isDeleting } = props
  const { t } = useTranslation("ownership")
  const { t: tCalc } = useTranslation("calculators")

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium text-muted-foreground">
        {t("saved.title")}
      </h4>
      <ul className="space-y-3">
        {comparisons.map((c) => {
          const label = c.name || formatEur(c.totalPropertyValue)
          return (
            <li key={c.id} className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">
                    {recommendationText(t, c.recommendation)}
                    {" · "}
                    {formatDate(c.createdAt, { dateStyle: "medium" })}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(c.id)}
                  disabled={isDeleting}
                  className="ml-2 text-destructive hover:text-destructive"
                  aria-label={tCalc("common.deleteItem", { label })}
                  title={tCalc("common.delete")}
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </Button>
              </div>
              <ShareLinkControl
                kind="ownership"
                recordId={c.id}
                shareId={c.shareId}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedComparisons }
