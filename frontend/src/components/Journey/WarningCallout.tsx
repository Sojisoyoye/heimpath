/**
 * Warning Callout Component
 * Renders journey tasks categorised as "warning": a quiet "Important"
 * block that surfaces caveats or risks. Not interactive (no checkbox).
 */

import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import type { JourneyTask } from "@/models/journey"

interface IProps {
  tasks: JourneyTask[]
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Quiet risk block listing warning tasks for a step. */
function WarningCallout(props: Readonly<IProps>) {
  const { tasks, className } = props
  const { t } = useTranslation("plan")

  if (tasks.length === 0) return null

  return (
    <div
      className={cn("border-l-2 border-destructive/60 py-1 pl-4", className)}
    >
      <div className="mb-2 flex items-center gap-2">
        <AlertTriangle
          className="h-4 w-4 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-foreground">
          {t("warning.important")}
        </span>
      </div>
      <ul className="space-y-1.5">
        {tasks.map((task) => (
          <li key={task.id}>
            <p className="text-sm font-medium">{task.title}</p>
            {task.description && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {task.description}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { WarningCallout }
