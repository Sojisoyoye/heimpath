/**
 * Red Flags Card
 * Rule-based warnings for the evaluated property, each with a question to ask.
 */

import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from "lucide-react"

import { cn } from "@/common/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { RedFlag } from "../types"

interface IProps {
  flags: RedFlag[]
  /** Flags left out without the pass (task #312); the top one is shown. */
  hiddenCount?: number
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const SEVERITY_STYLES: Record<
  RedFlag["severity"],
  { icon: typeof Info; label: string; className: string }
> = {
  high: {
    icon: AlertOctagon,
    label: "Red flag",
    className:
      "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-100",
  },
  warning: {
    icon: AlertTriangle,
    label: "Check",
    className:
      "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100",
  },
  info: {
    icon: Info,
    label: "Ask",
    className:
      "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100",
  },
}

/******************************************************************************
                              Components
******************************************************************************/

/** One warning with its follow-up question. */
function RedFlagItem(props: { flag: RedFlag }) {
  const { flag } = props
  const style = SEVERITY_STYLES[flag.severity]
  const Icon = style.icon

  return (
    <li
      className={cn("rounded-lg border p-3", style.className)}
      data-testid={`red-flag-${flag.code}`}
    >
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold">
            <span className="sr-only">{style.label}: </span>
            {flag.title}
          </p>
          <p className="text-sm opacity-90">{flag.detail}</p>
          <p className="text-xs">
            <span className="font-medium">Ask: </span>
            {flag.ask}
          </p>
        </div>
      </div>
    </li>
  )
}

/** Default component. List of red flags, or an all-clear note. */
function RedFlagsCard(props: IProps) {
  const { flags, hiddenCount = 0, className } = props
  const highCount = flags.filter((f) => f.severity === "high").length
  const isLimited = hiddenCount > 0

  return (
    <Card className={className} data-testid="red-flags-card">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          Red Flags
          {flags.length > 0 && !isLimited && (
            <span className="text-sm font-normal text-muted-foreground">
              {highCount > 0
                ? `${highCount} high risk, ${flags.length - highCount} to check`
                : `${flags.length} to check`}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {flags.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            No red flags from the numbers. Still read the exposé, the owners'
            meeting minutes and the energy certificate before you commit.
          </p>
        ) : (
          <ul className="space-y-2">
            {flags.map((flag) => (
              <RedFlagItem key={flag.code} flag={flag} />
            ))}
          </ul>
        )}
        {isLimited && (
          <p
            className="mt-3 text-sm font-medium"
            data-testid="hidden-red-flags"
          >
            {hiddenCount} more red flag{hiddenCount === 1 ? "" : "s"} with the
            HeimPath Pass
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Automatic checks based on the numbers you entered and state averages —
          general information, not financial advice.
        </p>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RedFlagsCard }
