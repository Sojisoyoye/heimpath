/**
 * Likelihood Badge
 * Total eligibility score with its likelihood label.
 */

import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { formatNumber } from "@/common/utils/formatters"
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

/** Likelihood labels as the backend and the scoring return them. */
const LIKELIHOOD_KEYS = {
  High: "high",
  Good: "good",
  Moderate: "moderate",
  Low: "low",
  "Very Low": "veryLow",
} as const

/******************************************************************************
                              Functions
******************************************************************************/

/** The likelihood label in the active language; unknown labels as they are. */
function likelihoodText(t: TFunction<"calculators">, label: string): string {
  const key = LIKELIHOOD_KEYS[label as keyof typeof LIKELIHOOD_KEYS]
  return key ? t(`eligibility.likelihood.${key}`) : label
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Outline score badge; red only for a very low score. */
function LikelihoodBadge(props: Readonly<IProps>) {
  const { score, label, size = "md" } = props
  const { t } = useTranslation("calculators")

  return (
    <Badge
      variant={BAD_LIKELIHOODS.has(label) ? "destructive" : "default"}
      className={cn("tabular-nums", size === "md" && "px-2 py-1 text-sm")}
    >
      {formatNumber(score, 1)}/100 {likelihoodText(t, label)}
    </Badge>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LikelihoodBadge, likelihoodText }
