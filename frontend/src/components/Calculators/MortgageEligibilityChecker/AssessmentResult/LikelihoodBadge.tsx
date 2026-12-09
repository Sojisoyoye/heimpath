/**
 * Likelihood Badge
 * Total eligibility score with its likelihood label.
 */

import { cn } from "@/common/utils"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  score: number
  label: string
  size?: "sm" | "md"
}

/******************************************************************************
                              Constants
******************************************************************************/

const LIKELIHOOD_COLORS: Record<string, string> = {
  High: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  Good: "bg-lime-100 text-lime-800 dark:bg-lime-900/30 dark:text-lime-400",
  Moderate:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  Low: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  "Very Low": "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Score badge coloured by likelihood. */
function LikelihoodBadge(props: Readonly<IProps>) {
  const { score, label, size = "md" } = props
  const colorClass = LIKELIHOOD_COLORS[label] || LIKELIHOOD_COLORS.Moderate

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold",
        colorClass,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
    >
      {score.toFixed(1)}/100 {label}
    </span>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LikelihoodBadge }
