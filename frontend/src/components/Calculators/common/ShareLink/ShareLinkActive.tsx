/**
 * Share Link Active
 * An existing share link: the URL with Copy and Stop sharing actions.
 */

import { Copy, Link2Off } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import useCustomToast from "@/hooks/useCustomToast"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  url: string
  /** Id of the notice describing what the link shows. */
  noticeId: string
  onStop: () => void
  isStopping: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Share URL with copy and revoke buttons. */
function ShareLinkActive(props: Readonly<IProps>) {
  const { url, noticeId, onStop, isStopping } = props
  const { showSuccessToast, showErrorToast } = useCustomToast()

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
        <Button
          variant="outline"
          size="sm"
          onClick={onStop}
          disabled={isStopping}
          className="text-destructive hover:text-destructive"
        >
          <Link2Off aria-hidden="true" className="h-4 w-4" />
          {isStopping ? "Stopping..." : "Stop sharing"}
        </Button>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ShareLinkActive }
