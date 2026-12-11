/**
 * Result Actions
 * Save (the one primary), "Change the numbers" (outline), then "Download PDF"
 * and "Share link" as text buttons. Without the pass, Save is outline and the
 * unlock button further down is the primary (task #312).
 */

import { Link } from "@tanstack/react-router"
import { Trans, useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { ShareLinkControl } from "../../common/ShareLink"
import type { EvaluateT } from "./translate"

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

/** Link to the plan settings, inside the save allowance text. */
const PLAN_LINK = (
  <Link
    to="/settings"
    search={{ tab: "plan" }}
    className="font-medium text-foreground underline"
  />
)

/** The free save allowance, or the limit once it's used up. */
function SaveAllowance(props: { save: ISaveState }) {
  const { save } = props
  const { t } = useTranslation("evaluate")
  if (save.isAtLimit) {
    return (
      <p
        className="mt-3 text-sm text-muted-foreground"
        data-testid="save-limit-reached"
      >
        {save.limit ? (
          <Trans
            t={t}
            i18nKey="paywall.saveLimit"
            values={{ limit: save.limit }}
            components={{ linkTo: PLAN_LINK }}
          />
        ) : (
          <Trans
            t={t}
            i18nKey="paywall.saveNeedsPass"
            components={{ linkTo: PLAN_LINK }}
          />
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
        {t("paywall.allowance", {
          remaining: save.remaining,
          limit: save.limit,
        })}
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
export function saveLabel(save: ISaveState, t: EvaluateT): string {
  if (save.isPending) return t("actions.saving")
  if (save.isSaved) return t("actions.saved")
  if (!canSaveNow(save)) return t("actions.unlockSaving")
  return t("actions.save")
}

/** Default component. The action row under the verdict. */
function ResultActions(props: IProps) {
  const { fullReport, save, onSave, onEdit, onDownloadPdf, onShare, share } =
    props
  const { t } = useTranslation("evaluate")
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
          {saveLabel(save, t)}
        </Button>
        <Button size="lg" variant="outline" className="px-4" onClick={onEdit}>
          {t("actions.edit")}
        </Button>
        {fullReport && (
          <>
            <Button
              size="lg"
              variant="ghost"
              className="px-2.5 text-muted-foreground"
              onClick={onDownloadPdf}
            >
              {t("actions.downloadPdf")}
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="px-2.5 text-muted-foreground"
              onClick={onShare}
              disabled={save.isPending}
              aria-expanded={share !== null}
            >
              {t("actions.share")}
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
