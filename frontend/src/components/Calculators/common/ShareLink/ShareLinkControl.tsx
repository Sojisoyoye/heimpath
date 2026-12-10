/**
 * Share Link Control
 * Opt-in sharing for a saved calculation: an explicit "Create share link"
 * button with a notice of what becomes public, then Copy / Stop sharing.
 * The notices (common.share.notices in calculators.json) say exactly what a
 * link makes public: keep each in sync with the backend's *PublicResponse
 * schema.
 */

import { Share2 } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import {
  buildShareUrl,
  type CalculationShareKind,
} from "@/common/utils/shareLinks"
import { Button } from "@/components/ui/button"
import {
  useCreateShareLink,
  useRevokeShareLink,
} from "@/hooks/mutations/useShareLinkMutations"
import { useCachedShareId } from "@/hooks/queries/useShareLinkQueries"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"
import { ShareLinkActive } from "./ShareLinkActive"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  kind: CalculationShareKind
  /** Id of the saved calculation. */
  recordId: string
  /**
   * Share id from the save response; null/undefined when not shared. Only
   * used until the record shows up in the cached saved list, which is then
   * the single source of truth for every control of this record.
   */
  shareId?: string | null
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Create, copy and revoke a calculation's share link. */
function ShareLinkControl(props: Readonly<IProps>) {
  const { kind, recordId } = props
  const noticeId = useId()
  const cachedShareId = useCachedShareId(kind, recordId)
  const [localShareId, setLocalShareId] = useState(props.shareId ?? null)
  const shareId = cachedShareId === undefined ? localShareId : cachedShareId
  // Where focus goes after this control's own create / stop action, so it
  // never drops to <body> when the element that had it disappears
  const [focusTarget, setFocusTarget] = useState<"link" | "create" | null>(null)
  const createButtonRef = useRef<HTMLButtonElement>(null)
  const linkInputRef = useRef<HTMLInputElement>(null)
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { t } = useTranslation("calculators")
  const createShare = useCreateShareLink()
  const revokeShare = useRevokeShareLink()

  const handleCreate = () => {
    createShare.mutate(
      { kind, id: recordId },
      {
        onSuccess: (newShareId) => {
          setLocalShareId(newShareId)
          setFocusTarget("link")
          showSuccessToast(t("common.share.created"))
        },
        onError: handleError.bind(showErrorToast),
      },
    )
  }

  const handleStop = () => {
    revokeShare.mutate(
      { kind, id: recordId },
      {
        onSuccess: () => {
          setLocalShareId(null)
          setFocusTarget("create")
          showSuccessToast(t("common.share.stopped"))
        },
        onError: handleError.bind(showErrorToast),
      },
    )
  }

  // New link -> focus it; after "Stop sharing" -> focus the "Create share
  // link" button that replaces it. Applied once, then cleared.
  useEffect(() => {
    const target =
      focusTarget === "link" && shareId
        ? linkInputRef.current
        : focusTarget === "create" && !shareId
          ? createButtonRef.current
          : null
    if (!target) return
    target.focus()
    setFocusTarget(null)
  }, [focusTarget, shareId])

  return (
    <div className="space-y-2">
      <p id={noticeId} className="text-xs text-muted-foreground">
        {t(`common.share.notices.${kind}`)}
      </p>
      {shareId ? (
        <ShareLinkActive
          url={buildShareUrl(kind, shareId)}
          noticeId={noticeId}
          onStop={handleStop}
          isStopping={revokeShare.isPending}
          inputRef={linkInputRef}
        />
      ) : (
        <Button
          ref={createButtonRef}
          variant="outline"
          size="sm"
          onClick={handleCreate}
          disabled={createShare.isPending}
          aria-describedby={noticeId}
        >
          <Share2 aria-hidden="true" className="h-4 w-4" />
          {createShare.isPending
            ? t("common.share.creating")
            : t("common.share.create")}
        </Button>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ShareLinkControl }
