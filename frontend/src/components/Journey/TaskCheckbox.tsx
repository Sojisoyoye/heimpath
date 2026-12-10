/**
 * Task Checkbox Component
 * Individual task item with completion toggle
 */

import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { Checkbox } from "@/components/ui/checkbox"
import type { JourneyTask } from "@/models/journey"

interface IProps {
  task: JourneyTask
  onToggle: (taskId: string, isCompleted: boolean) => void
  disabled?: boolean
  /** Mark tasks that do not block the step as "Optional". */
  showOptionalLabel?: boolean
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Task item with checkbox. */
function TaskCheckbox(props: IProps) {
  const {
    task,
    onToggle,
    disabled = false,
    showOptionalLabel = false,
    className,
  } = props
  const { t } = useTranslation("plan")

  const handleChange = (checked: boolean) => {
    onToggle(task.id, checked)
  }

  return (
    <div
      className={cn(
        "flex min-h-[44px] items-start gap-3 rounded-md px-2 py-2.5 transition-colors",
        !disabled && "hover:bg-muted",
        className,
      )}
    >
      <Checkbox
        id={`task-${task.id}`}
        checked={task.is_completed}
        onCheckedChange={handleChange}
        disabled={disabled}
        className="mt-0.5 size-5 shadow-none data-[state=checked]:border-foreground data-[state=checked]:bg-foreground sm:size-4 dark:data-[state=checked]:bg-foreground"
      />
      <label
        htmlFor={`task-${task.id}`}
        className={cn(
          "flex-1 cursor-pointer text-[15px] leading-snug",
          task.is_completed && "text-muted-foreground line-through",
          disabled && "cursor-not-allowed",
        )}
      >
        {task.title}
        {showOptionalLabel && !task.is_required && (
          <span className="ml-1.5 text-[13px] font-normal text-ink-3 no-underline">
            {t("plan.optional")}
          </span>
        )}
        {task.description && (
          <span className="mt-0.5 block text-[13px] font-normal text-muted-foreground">
            {task.description}
          </span>
        )}
      </label>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TaskCheckbox }
