/**
 * Assessment Options
 * Select options (value + display label) for the financing assessment inputs.
 */

import type {
  EmploymentStatus,
  FinancingResidencyStatus,
  SchufaRating,
} from "@/models/calculator"

/******************************************************************************
                              Constants
******************************************************************************/

export const EMPLOYMENT_OPTIONS: { value: EmploymentStatus; label: string }[] =
  [
    { value: "permanent", label: "Permanent (Unbefristet)" },
    { value: "fixed_term", label: "Fixed-term (Befristet)" },
    { value: "self_employed", label: "Self-employed (Selbstständig)" },
    { value: "freelance", label: "Freelance (Freiberuflich)" },
    { value: "civil_servant", label: "Civil Servant (Beamter)" },
  ]

export const SCHUFA_OPTIONS: { value: SchufaRating; label: string }[] = [
  { value: "excellent", label: "Excellent — 776-999 pts" },
  { value: "good", label: "Good — 709-775 pts" },
  { value: "acceptable", label: "Acceptable — 642-708 pts" },
  { value: "sufficient", label: "Sufficient — 100-641 pts" },
  { value: "insufficient", label: "Insufficient — no score" },
  { value: "unknown", label: "Unknown / Not yet obtained" },
]

export const RESIDENCY_OPTIONS: {
  value: FinancingResidencyStatus
  label: string
}[] = [
  { value: "german_citizen", label: "German Citizen" },
  { value: "eu_citizen", label: "EU Citizen" },
  { value: "permanent_resident", label: "Permanent Resident" },
  { value: "temporary_resident", label: "Temporary Resident" },
  { value: "non_eu", label: "Non-EU Resident" },
  { value: "non_resident", label: "Non-Resident (Buying from Abroad)" },
]

/******************************************************************************
                              Functions
******************************************************************************/

/** Display label for an option value, falling back to the raw value. */
export function optionLabel(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string,
): string {
  return options.find((o) => o.value === value)?.label ?? value
}
