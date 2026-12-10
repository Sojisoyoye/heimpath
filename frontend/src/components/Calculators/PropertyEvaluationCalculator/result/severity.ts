/**
 * Red flag severity → the tag on "things to ask" (pure, unit-tested in
 * tests/evaluation-verdict.spec.ts). The names match the API's RedFlag
 * severity ("high" | "warning" | "info"); "high" is the only one in risk red,
 * and the one to count as "high risk" anywhere else.
 */

import { type EvaluateT, englishT } from "./translate"

export type FlagSeverity = "high" | "warning" | "info"

export interface ISeverityTag {
  label: string
  /** Badge variant: muted red for high risk, neutral otherwise. */
  variant: "destructive" | "default"
}

/** Badge variant per severity; the label is translated when it's shown. */
export const SEVERITY_VARIANTS: Record<FlagSeverity, ISeverityTag["variant"]> =
  {
    high: "destructive",
    warning: "default",
    info: "default",
  }

function isSeverity(value: string): value is FlagSeverity {
  return Object.hasOwn(SEVERITY_VARIANTS, value)
}

/** Tag for a severity; unknown values read as a neutral "Ask". */
export function severityTag(
  severity: string,
  t: EvaluateT = englishT,
): ISeverityTag {
  const key = isSeverity(severity) ? severity : "info"
  return {
    label: t(`redFlags.severity.${key}`),
    variant: SEVERITY_VARIANTS[key],
  }
}
