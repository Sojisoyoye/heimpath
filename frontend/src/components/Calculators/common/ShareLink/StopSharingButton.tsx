/**
 * Stop Sharing Button
 * Revokes a share link after an inline confirmation, since everyone who
 * has the link loses access at once.
 */

import { Link2Off } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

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
  const { t } = useTranslation("calculators")

  if (!isConfirming) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsConfirming(true)}
        className="text-destructive hover:text-destructive"
      >
        <Link2Off aria-hidden="true" className="h-4 w-4" />
        {t("common.share.stop")}
      </Button>
    )
  }

  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">{t("common.share.confirmLegend")}</legend>
      <span className="text-xs text-muted-foreground">
        {t("common.share.confirmBody")}
      </span>
      <Button
        variant="destructive"
        size="sm"
        onClick={onConfirm}
        disabled={isStopping}
        autoFocus
      >
        {isStopping ? t("common.share.stopping") : t("common.share.confirm")}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsConfirming(false)}
        disabled={isStopping}
      >
        {t("common.share.cancel")}
      </Button>
    </fieldset>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StopSharingButton }
