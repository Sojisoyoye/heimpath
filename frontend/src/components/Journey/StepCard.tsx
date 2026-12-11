/**
 * Step Card Component
 * Collapsible journey step with status, dynamic content, and tasks
 */

import { Check, ChevronRight, Circle, Clock, Sparkles } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PHASE_COLORS } from "@/common/constants"
import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { JourneyStep, StepStatus } from "@/models/journey"
import { STEP_CONTENT_REGISTRY, StepBody } from "./StepContent/StepBody"

interface IProps {
  step: JourneyStep
  isActive?: boolean
  /** Initial expanded state (uncontrolled). Ignored when isExpanded is provided. */
  defaultExpanded?: boolean
  /** Controlled expanded state. Takes precedence over internal state. */
  isExpanded?: boolean
  /** Controlled toggle callback. Required when isExpanded is provided. */
  onToggleExpanded?: () => void
  showPhaseBadge?: boolean
  onTaskToggle?: (stepId: string, taskId: string, isCompleted: boolean) => void
  onStepOpen?: (stepId: string) => void
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Badge icon and variant per status; the label is stepCard.status.<status>. */
const STATUS_CONFIG: Record<
  StepStatus,
  {
    icon: typeof Check
    variant: "default" | "secondary" | "outline"
  }
> = {
  not_started: { icon: Circle, variant: "outline" },
  in_progress: { icon: Clock, variant: "outline" },
  completed: { icon: Check, variant: "outline" },
  skipped: { icon: Circle, variant: "outline" },
}

/******************************************************************************
                              Components
******************************************************************************/

/** Step status badge. */
function StatusBadge(props: { status: StepStatus }) {
  const { status } = props
  const { t } = useTranslation("plan")
  const config = STATUS_CONFIG[status]
  const Icon = config.icon

  return (
    <Badge variant={config.variant} className="gap-1">
      <Icon className="h-3 w-3" />
      {t(`stepCard.status.${status}`)}
    </Badge>
  )
}

/** Default component. Collapsible step card. */
function StepCard(props: IProps) {
  const {
    step,
    isActive = false,
    defaultExpanded = false,
    isExpanded: isExpandedProp,
    onToggleExpanded,
    showPhaseBadge = true,
    onTaskToggle,
    onStepOpen,
    className,
  } = props
  const { t } = useTranslation("plan")

  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded)
  const isExpanded =
    isExpandedProp !== undefined ? isExpandedProp : internalExpanded

  const hasContentRenderer = step.content_key
    ? !!STEP_CONTENT_REGISTRY[step.content_key]
    : false

  const hasTasks = step.tasks.length > 0
  const hasBody =
    hasContentRenderer || hasTasks || !!step.estimated_duration_days

  const handleToggleExpanded = () => {
    if (!hasBody) return
    if (onToggleExpanded) {
      onToggleExpanded()
    } else {
      setInternalExpanded(!internalExpanded)
    }
  }

  return (
    <Card
      className={cn(
        "gap-0 overflow-hidden py-0 transition-all",
        isActive &&
          "border-l-[3px] border-l-primary ring-2 ring-primary ring-offset-2",
        className,
      )}
    >
      <CardHeader
        className={cn("px-4 py-3", hasBody && "cursor-pointer select-none")}
        onClick={handleToggleExpanded}
      >
        {/* min-w-0: the header is a grid whose items would otherwise grow to
            their min-content width and push the badges and description past
            the card's right edge on a phone. */}
        <div className="flex min-w-0 items-center gap-2">
          {hasBody && (
            <ChevronRight
              className={cn(
                "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
                isExpanded && "rotate-90",
              )}
            />
          )}
          {showPhaseBadge && (
            <Badge
              variant="outline"
              className={cn("shrink-0 text-xs", PHASE_COLORS[step.phase])}
            >
              {t(`phases.${step.phase}`)}
            </Badge>
          )}
          <span className="shrink-0 text-xs text-muted-foreground">
            {t("stepCard.step", { number: step.step_number })}
          </span>
          <span className="text-xs text-muted-foreground">·</span>
          <CardTitle
            className={cn(
              "min-w-0 text-sm",
              isExpanded ? "break-words" : "truncate",
            )}
            title={step.title}
          >
            {step.title}
          </CardTitle>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {step.is_personalised && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium">
                    <Sparkles className="h-3 w-3 text-primary" />
                    {t("stepCard.forYou")}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={6}>
                  {t("stepCard.forYouTooltip")}
                </TooltipContent>
              </Tooltip>
            )}
            <StatusBadge status={step.status} />
          </div>
        </div>
        {isExpanded && step.description && (
          <CardDescription className="mt-1 min-w-0 break-words pl-6">
            {step.description}
          </CardDescription>
        )}
      </CardHeader>

      {hasBody && (
        <div
          className="grid transition-[grid-template-rows] duration-300 ease-in-out"
          style={{ gridTemplateRows: isExpanded ? "1fr" : "0fr" }}
        >
          <div className="overflow-hidden">
            <CardContent className="pt-0">
              {isExpanded && (
                <StepBody
                  step={step}
                  onTaskToggle={onTaskToggle}
                  onStepOpen={onStepOpen}
                />
              )}
            </CardContent>
          </div>
        </div>
      )}
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StepCard }
