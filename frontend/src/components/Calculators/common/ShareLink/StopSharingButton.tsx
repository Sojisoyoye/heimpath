/**
 * Stop Sharing Button
 * Revokes a share link after an inline confirmation, since everyone who
 * has the link loses access at once.
 */

import { Link2Off } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  onConfirm: () => void
  isStopping: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Stop sharing" with a confirm / cancel step. */
function StopSharingButton(props: Readonly<IProps>) {
  const { onConfirm, isStopping } = props
  const [isConfirming, setIsConfirming] = useState(false)

  if (!isConfirming) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsConfirming(true)}
        className="text-destructive hover:text-destructive"
      >
        <Link2Off aria-hidden="true" className="h-4 w-4" />
        Stop sharing
      </Button>
    )
  }

  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">Confirm stop sharing</legend>
      <span className="text-xs text-muted-foreground">
        The link will stop working for everyone who has it.
      </span>
      <Button
        variant="destructive"
        size="sm"
        onClick={onConfirm}
        disabled={isStopping}
        autoFocus
      >
        {isStopping ? "Stopping..." : "Yes, stop sharing"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsConfirming(false)}
        disabled={isStopping}
      >
        Cancel
      </Button>
    </fieldset>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StopSharingButton }
