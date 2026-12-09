/**
 * Share Link Active
 * An existing share link: the URL with Copy and Stop sharing actions.
 */

import { Copy } from "lucide-react"
import { useEffect, useRef } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import useCustomToast from "@/hooks/useCustomToast"
import { StopSharingButton } from "./StopSharingButton"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  url: string
  /** Id of the notice describing what the link shows. */
  noticeId: string
  onStop: () => void
  isStopping: boolean
  /** Move focus to the link, e.g. right after it was created. */
  focusOnMount?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Share URL with copy and revoke buttons. */
function ShareLinkActive(props: Readonly<IProps>) {
  const { url, noticeId, onStop, isStopping, focusOnMount } = props
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus()
  }, [focusOnMount])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      showSuccessToast("Share link copied to clipboard")
    } catch {
      showErrorToast("Could not copy the link. Select it and copy it manually.")
    }
  }

  return (
    <div className="space-y-2">
      <Input
        ref={inputRef}
        value={url}
        readOnly
        aria-label="Share link"
        aria-describedby={noticeId}
        className="text-xs"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={handleCopy}>
          <Copy aria-hidden="true" className="h-4 w-4" />
          Copy
        </Button>
        <StopSharingButton onConfirm={onStop} isStopping={isStopping} />
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ShareLinkActive }
