/**
 * Result Actions
 * Save (the one primary), "Change the numbers" (outline), then "Download PDF"
 * and "Share link" as text buttons. Without the pass, Save is outline and the
 * unlock button further down is the primary (task #312).
 */

import { Link } from "@tanstack/react-router"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { ShareLinkControl } from "../../common/ShareLink"

export interface ISaveState {
  /** The pass, or a free allowance with saves left. */
  canSave: boolean
  isPending: boolean
  /** The current numbers are saved. */
  isSaved: boolean
  isAtLimit: boolean
  limit: number | null
  remaining: number | null
}

interface IProps {
  fullReport: boolean
  save: ISaveState
  onSave: () => void
  onEdit: () => void
  onDownloadPdf: () => void
  onShare: () => void
  /** Saved record to share; shown once the user asks for a link. */
  share: { recordId: string; shareId: string | null } | null
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Scroll to the unlock section (free users' Save opens the offer). */
export function scrollToUnlock() {
  document
    .getElementById("evaluation-unlock")
    ?.scrollIntoView({ behavior: "smooth", block: "start" })
}

/******************************************************************************
                              Components
******************************************************************************/

/** The free save allowance, or the limit once it's used up. */
function SaveAllowance(props: { save: ISaveState }) {
  const { save } = props
  if (save.isAtLimit) {
    return (
      <p
        className="mt-3 text-sm text-muted-foreground"
        data-testid="save-limit-reached"
      >
        {save.limit ? (
          <>
            You've saved {save.limit} properties, the free limit.{" "}
            <Link
              to="/settings"
              search={{ tab: "plan" }}
              className="font-medium text-foreground underline"
            >
              Get the HeimPath Pass to save more
            </Link>{" "}
            or delete one from your properties.
          </>
        ) : (
          <>
            Saving properties needs the HeimPath Pass.{" "}
            <Link
              to="/settings"
              search={{ tab: "plan" }}
              className="font-medium text-foreground underline"
            >
              See the pass
            </Link>
          </>
        )}
      </p>
    )
  }
  if (save.limit !== null && save.remaining !== null) {
    return (
      <p
        className="mt-3 text-sm text-muted-foreground"
        data-testid="save-allowance"
      >
        {save.remaining} of {save.limit} free saved properties left
      </p>
    )
  }
  return null
}

/** Saving works now: the pass, or free saves left. */
export function canSaveNow(save: ISaveState): boolean {
  return save.canSave && !save.isAtLimit
}

/**
 * Label for the save button. Without the pass or a free save left the button
 * opens the unlock offer, and says so.
 */
export function saveLabel(save: ISaveState): string {
  if (save.isPending) return "Saving..."
  if (save.isSaved) return "Saved"
  if (!canSaveNow(save)) return "Unlock saving"
  return "Save this property"
}

/** Default component. The action row under the verdict. */
function ResultActions(props: IProps) {
  const { fullReport, save, onSave, onEdit, onDownloadPdf, onShare, share } =
    props
  const saveWorks = canSaveNow(save)

  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-center gap-2">
        {/* On mobile the save button lives in the sticky bar. */}
        <Button
          size="lg"
          variant={fullReport && !save.isSaved ? "default" : "outline"}
          // Saved reads as a quiet done state, not a faded primary.
          className={cn(
            "hidden px-4 sm:inline-flex",
            save.isSaved && "disabled:opacity-100",
          )}
          onClick={saveWorks ? onSave : scrollToUnlock}
          disabled={save.isPending || save.isSaved}
          data-primary-cta={fullReport && !save.isSaved ? "" : undefined}
          data-testid="save-evaluation"
        >
          {saveLabel(save)}
        </Button>
        <Button size="lg" variant="outline" className="px-4" onClick={onEdit}>
          Change the numbers
        </Button>
        {fullReport && (
          <>
            <Button
              size="lg"
              variant="ghost"
              className="px-2.5 text-muted-foreground"
              onClick={onDownloadPdf}
            >
              Download PDF
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="px-2.5 text-muted-foreground"
              onClick={onShare}
              disabled={save.isPending}
              aria-expanded={share !== null}
            >
              Share link
            </Button>
          </>
        )}
      </div>
      {share && (
        <div className="mt-4 max-w-md">
          <ShareLinkControl
            kind="evaluation"
            recordId={share.recordId}
            shareId={share.shareId}
          />
        </div>
      )}
      {save.canSave && <SaveAllowance save={save} />}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ResultActions }
