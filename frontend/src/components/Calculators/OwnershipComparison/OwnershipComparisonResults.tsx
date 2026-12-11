/**
 * Ownership Comparison Results
 * Headline comparison, save form, opt-in sharing and the saved list.
 */

import { Save } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { ProfessionalsLink } from "@/components/Professionals"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import type {
  OwnershipComparisonResult,
  OwnershipComparisonSummary,
} from "@/models/ownershipComparison"
import { ShareLinkControl } from "../common/ShareLink"
import { OwnershipComparisonHeadline } from "./OwnershipComparisonHeadline"
import { SavedComparisons } from "./SavedComparisons"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  results: OwnershipComparisonResult
  onSave: (name: string) => void
  isSaving: boolean
  /** The comparison just saved from these results, if any. */
  savedRecord?: { id: string; shareId?: string | null } | null
  savedComparisons: OwnershipComparisonSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Results panel of the ownership comparison. */
function OwnershipComparisonResults(props: Readonly<IProps>) {
  const {
    results,
    onSave,
    isSaving,
    savedRecord,
    savedComparisons,
    onDelete,
    isDeleting,
  } = props
  const [saveName, setSaveName] = useState("")
  const { t } = useTranslation("ownership")

  return (
    <div className="space-y-6">
      <OwnershipComparisonHeadline results={results} />

      <ProfessionalsLink topic="tax" />

      <Separator />

      {/* Save */}
      <div className="space-y-2">
        <Input
          aria-label={t("save.nameLabel")}
          placeholder={t("save.namePlaceholder")}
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
          <Save aria-hidden="true" className="h-4 w-4" />
          {isSaving ? t("save.saving") : t("save.button")}
        </Button>
      </div>

      {savedRecord && (
        <ShareLinkControl
          key={savedRecord.id}
          kind="ownership"
          recordId={savedRecord.id}
          shareId={savedRecord.shareId}
        />
      )}

      {savedComparisons.length > 0 && (
        <SavedComparisons
          comparisons={savedComparisons}
          onDelete={onDelete}
          isDeleting={isDeleting}
        />
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipComparisonResults }
