/**
 * Assessment Options
 * Select option values for the financing assessment inputs, in display
 * order. Their labels are in calculators.json (eligibility.detailed.*Options).
 */

import type {
  EmploymentStatus,
  FinancingResidencyStatus,
  SchufaRating,
} from "@/models/calculator"

/******************************************************************************
                              Constants
******************************************************************************/

export const EMPLOYMENT_OPTIONS: readonly EmploymentStatus[] = [
  "permanent",
  "fixed_term",
  "self_employed",
  "freelance",
  "civil_servant",
]

export const SCHUFA_OPTIONS: readonly SchufaRating[] = [
  "excellent",
  "good",
  "acceptable",
  "sufficient",
  "insufficient",
  "unknown",
]

export const RESIDENCY_OPTIONS: readonly FinancingResidencyStatus[] = [
  "german_citizen",
  "eu_citizen",
  "permanent_resident",
  "temporary_resident",
  "non_eu",
  "non_resident",
]
