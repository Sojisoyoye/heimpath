/**
 * Ownership Comparison Results
 * Side-by-side summary cards with breakeven indicator, save, and saved list
 */

import { ExternalLink, Save, Trash2 } from "lucide-react"
import { useState } from "react"
import { buildShareUrl } from "@/common/utils/shareLinks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import type {
  OwnershipComparisonResult,
  OwnershipComparisonSummary,
} from "@/models/ownershipComparison"
import { OwnershipComparisonHeadline } from "./OwnershipComparisonHeadline"

interface IProps {
  results: OwnershipComparisonResult
  onSave: (name: string) => void
  isSaving: boolean
  savedComparisons: OwnershipComparisonSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipComparisonResults(props: Readonly<IProps>) {
  const { results, onSave, isSaving, savedComparisons, onDelete, isDeleting } =
    props
  const [saveName, setSaveName] = useState("")

  return (
    <div className="space-y-6">
      <OwnershipComparisonHeadline results={results} />

      <Separator />

      {/* Save */}
      <div className="space-y-2">
        <Input
          placeholder="Name this comparison (optional)"
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
        />
        <Button
          onClick={() => {
            onSave(saveName)
            setSaveName("")
          }}
          disabled={isSaving}
          className="w-full gap-2"
        >
          <Save className="h-4 w-4" />
          {isSaving ? "Saving..." : "Save Comparison"}
        </Button>
      </div>

      {/* Saved list */}
      {savedComparisons.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">
            Saved Comparisons
          </h4>
          {savedComparisons.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate">
                  {c.name || CURRENCY.format(c.totalPropertyValue)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {c.recommendation}
                  {" · "}
                  {new Date(c.createdAt).toLocaleDateString("de-DE")}
                </p>
              </div>
              <div className="flex items-center gap-1 ml-2">
                {c.shareId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (!c.shareId) return
                      const url = buildShareUrl("ownership", c.shareId)
                      navigator.clipboard.writeText(url)
                    }}
                    title="Copy share link"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(c.id)}
                  disabled={isDeleting}
                  className="text-destructive hover:text-destructive"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipComparisonResults }
