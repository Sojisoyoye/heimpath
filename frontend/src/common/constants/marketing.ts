/**
 * Single source of truth for marketing claims shown across the landing,
 * pricing and auth pages. Numbers live in marketing.json so the backend test
 * suite (tests/core/test_marketing_claims.py) can verify them against the
 * seeded laws, glossary terms, articles and journey templates. Never
 * hardcode these numbers in components.
 */
import MARKETING from "./marketing.json"

/******************************************************************************
                              Counts
******************************************************************************/

export const LAW_COUNT = MARKETING.lawCount
export const GLOSSARY_TERM_MINIMUM = MARKETING.glossaryTermMinimum
export const ARTICLE_MINIMUM = MARKETING.articleMinimum
export const JOURNEY_PHASE_RANGE = {
  min: MARKETING.journey.minPhases,
  max: MARKETING.journey.maxPhases,
} as const
export const JOURNEY_STEP_RANGE = {
  min: MARKETING.journey.minSteps,
  max: MARKETING.journey.maxSteps,
} as const

/******************************************************************************
                              Journey phases
******************************************************************************/

export type JourneyPhaseKey =
  | "research"
  | "preparation"
  | "buying"
  | "closing"
  | "ownership"
  | "rental_setup"

interface IJourneyPhase {
  key: JourneyPhaseKey
  label: string
  isInvestorOnly: boolean
}

/** Buying journey phases in order; keys match backend JourneyPhase values. */
export const JOURNEY_PHASES: readonly IJourneyPhase[] = [
  { key: "research", label: "Research", isInvestorOnly: false },
  { key: "preparation", label: "Preparation", isInvestorOnly: false },
  { key: "buying", label: "Buying", isInvestorOnly: false },
  { key: "closing", label: "Closing", isInvestorOnly: false },
  { key: "ownership", label: "Ownership", isInvestorOnly: false },
  { key: "rental_setup", label: "Rental Setup", isInvestorOnly: true },
]

/******************************************************************************
                              Display strings
******************************************************************************/

export const LAWS_LABEL = `${LAW_COUNT} German real estate laws`
export const GLOSSARY_LABEL = `${GLOSSARY_TERM_MINIMUM}+ German property terms`
export const ARTICLES_LABEL = `${ARTICLE_MINIMUM}+ in-depth guides`
export const JOURNEY_SUMMARY = `${JOURNEY_PHASE_RANGE.min}–${JOURNEY_PHASE_RANGE.max} phases, ${JOURNEY_STEP_RANGE.min}–${JOURNEY_STEP_RANGE.max} steps`
