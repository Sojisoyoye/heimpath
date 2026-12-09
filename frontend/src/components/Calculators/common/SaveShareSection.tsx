import { Save } from "lucide-react"

import type { CalculationShareKind } from "@/common/utils/shareLinks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { isLoggedIn } from "@/hooks/useAuth"
import { SaveSignUpCta } from "../../Tools/ToolsCta"
import { ShareLinkControl } from "./ShareLink"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  saveName: string
  onSaveNameChange: (value: string) => void
  onSave: () => void
  isSaving: boolean
  /** Share link kind of the calculation. */
  shareKind: CalculationShareKind
  /** The calculation just saved; enables opt-in sharing. */
  savedRecord?: { id: string; shareId?: string | null } | null
}

/******************************************************************************
                              Components
******************************************************************************/

/** Save controls plus opt-in sharing when authenticated, else sign-up CTA. */
function SaveShareSection(props: Readonly<IProps>) {
  const {
    saveName,
    onSaveNameChange,
    onSave,
    isSaving,
    shareKind,
    savedRecord,
  } = props

  if (!isLoggedIn()) {
    return <SaveSignUpCta />
  }

  return (
    <>
      <div className="space-y-2">
        <Input
          aria-label="Calculation name"
          placeholder="Name this calculation (optional)"
          value={saveName}
          onChange={(e) => onSaveNameChange(e.target.value)}
        />
        <Button onClick={onSave} disabled={isSaving} className="w-full gap-2">
          <Save className="h-4 w-4" />
          {isSaving ? "Saving..." : "Save Calculation"}
        </Button>
      </div>
      {savedRecord && (
        <ShareLinkControl
          key={savedRecord.id}
          kind={shareKind}
          recordId={savedRecord.id}
          shareId={savedRecord.shareId}
        />
      )}
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SaveShareSection }
