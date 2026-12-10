/**
 * Red flag severity → the tag on "things to ask" (pure, unit-tested in
 * tests/evaluation-verdict.spec.ts). The names match the API's RedFlag
 * severity ("high" | "warning" | "info"); "high" is the only one in risk red,
 * and the one to count as "high risk" anywhere else.
 */

export type FlagSeverity = "high" | "warning" | "info"

export interface ISeverityTag {
  label: string
  /** Badge variant: muted red for high risk, neutral otherwise. */
  variant: "destructive" | "default"
}

export const SEVERITY_TAGS: Record<FlagSeverity, ISeverityTag> = {
  high: { label: "High risk", variant: "destructive" },
  warning: { label: "Check", variant: "default" },
  info: { label: "Ask", variant: "default" },
}

/** Tag for a severity; unknown values read as a neutral "Ask". */
export function severityTag(severity: string): ISeverityTag {
  return SEVERITY_TAGS[severity as FlagSeverity] ?? SEVERITY_TAGS.info
}
