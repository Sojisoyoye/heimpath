/**
 * Plan Segments
 * A thin progress bar with one segment per step; done steps are filled.
 */

import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"

interface IProps {
  completed: number
  total: number
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Thin segmented progress bar. */
function PlanSegments(props: Readonly<IProps>) {
  const { completed, total, className } = props
  const { t } = useTranslation("plan")

  return (
    <div
      role="progressbar"
      aria-label={t("progress.label")}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={completed}
      aria-valuetext={t("progress.valueText", { completed, total })}
      className={cn("flex gap-1", className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-1 flex-1 rounded-sm",
            i < completed ? "bg-primary" : "bg-border",
          )}
        />
      ))}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanSegments }
