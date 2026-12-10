/**
 * Likelihood Badge
 * Total eligibility score with its likelihood label.
 */

import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"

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

/** Likelihoods that mean a bank will probably say no. */
const BAD_LIKELIHOODS = new Set(["Very Low"])

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Outline score badge; red only for a very low score. */
function LikelihoodBadge(props: Readonly<IProps>) {
  const { score, label, size = "md" } = props

  return (
    <Badge
      variant={BAD_LIKELIHOODS.has(label) ? "destructive" : "default"}
      className={cn("tabular-nums", size === "md" && "px-2 py-1 text-sm")}
    >
      {score.toFixed(1)}/100 {label}
    </Badge>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LikelihoodBadge }
