/**
 * FieldTooltip
 * Info icon with tooltip that works on both desktop (hover) and mobile (tap)
 */

import { Info } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface IProps {
  text: string
  /** The field's label; names the button ("More about …"). */
  label?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Info icon that shows a tooltip on hover (desktop) or tap (mobile). */
function FieldTooltip(props: Readonly<IProps>) {
  const { text, label } = props
  const { t } = useTranslation("calculators")
  const [open, setOpen] = useState(false)

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        type="button"
        className="inline-flex align-middle ml-1"
        aria-label={
          label ? t("common.moreAbout", { label }) : t("common.moreInfo")
        }
        onClick={(e) => {
          e.preventDefault()
          setOpen((prev) => !prev)
        }}
      >
        <Info
          className="h-3.5 w-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4} className="max-w-64">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FieldTooltip }
