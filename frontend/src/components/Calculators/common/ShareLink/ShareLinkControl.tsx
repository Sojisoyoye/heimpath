/**
 * Share Link Control
 * Opt-in sharing for a saved calculation: an explicit "Create share link"
 * button with a notice of what becomes public, then Copy / Stop sharing.
 */

import { Share2 } from "lucide-react"
import { useEffect, useId, useState } from "react"

import { SHARE_NOTICES } from "@/common/constants/shareNotices"
import {
  buildShareUrl,
  type CalculationShareKind,
} from "@/common/utils/shareLinks"
import { Button } from "@/components/ui/button"
import {
  useCreateShareLink,
  useRevokeShareLink,
} from "@/hooks/mutations/useShareLinkMutations"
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
  /** Current share id from the server; null/undefined when not shared. */
  shareId?: string | null
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Create, copy and revoke a calculation's share link. */
function ShareLinkControl(props: Readonly<IProps>) {
  const { kind, recordId } = props
  const noticeId = useId()
  const [shareId, setShareId] = useState(props.shareId ?? null)
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const createShare = useCreateShareLink()
  const revokeShare = useRevokeShareLink()

  // Follow server state (e.g. the saved list refetched after a change)
  useEffect(() => setShareId(props.shareId ?? null), [props.shareId])

  const handleCreate = () => {
    createShare.mutate(
      { kind, id: recordId },
      {
        onSuccess: (newShareId) => {
          setShareId(newShareId)
          showSuccessToast("Share link created")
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
          setShareId(null)
          showSuccessToast("Sharing stopped. The old link no longer works.")
        },
        onError: handleError.bind(showErrorToast),
      },
    )
  }

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <p id={noticeId} className="text-xs text-muted-foreground">
        {SHARE_NOTICES[kind]}
      </p>
      {shareId ? (
        <ShareLinkActive
          url={buildShareUrl(kind, shareId)}
          noticeId={noticeId}
          onStop={handleStop}
          isStopping={revokeShare.isPending}
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={handleCreate}
          disabled={createShare.isPending}
          aria-describedby={noticeId}
        >
          <Share2 aria-hidden="true" className="h-4 w-4" />
          {createShare.isPending ? "Creating..." : "Create share link"}
        </Button>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ShareLinkControl }
