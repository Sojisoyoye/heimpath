/**
 * Share Link Active
 * An existing share link: the URL with Copy and Stop sharing actions.
 */

import { Copy } from "lucide-react"
import type { Ref } from "react"
import { useTranslation } from "react-i18next"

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
  /** Lets the parent focus the link, e.g. right after creating it. */
  inputRef?: Ref<HTMLInputElement>
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Share URL with copy and revoke buttons. */
function ShareLinkActive(props: Readonly<IProps>) {
  const { url, noticeId, onStop, isStopping, inputRef } = props
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { t } = useTranslation("calculators")

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      showSuccessToast(t("common.share.copied"))
    } catch {
      showErrorToast(t("common.share.copyFailed"))
    }
  }

  return (
    <div className="space-y-2">
      <Input
        ref={inputRef}
        value={url}
        readOnly
        aria-label={t("common.share.linkLabel")}
        aria-describedby={noticeId}
        className="text-xs"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={handleCopy}>
          <Copy aria-hidden="true" className="h-4 w-4" />
          {t("common.share.copy")}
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
