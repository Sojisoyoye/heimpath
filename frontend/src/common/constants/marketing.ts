/**
 * Single source of truth for marketing claims shown across the landing,
 * pricing and auth pages. Numbers live in marketing.json so the backend test
 * suite (tests/core/test_marketing_claims.py) can verify them against the
 * seeded laws, glossary terms, articles, state tax table, journey templates
 * and the pass settings. Every metric carries a `source` naming where the
 * number comes from (UWG §5). Never hardcode these numbers in components.
 */
import MARKETING from "./marketing.json"

/******************************************************************************
                              Counts
******************************************************************************/

export const LAW_COUNT = MARKETING.lawCount.value
export const GLOSSARY_TERM_MINIMUM = MARKETING.glossaryTermMinimum.value
export const ARTICLE_MINIMUM = MARKETING.articleMinimum.value
/** German federal states covered by the transfer tax table. */
export const STATE_COUNT = MARKETING.stateCount.value
export const JOURNEY_PHASE_RANGE = {
  min: MARKETING.journey.minPhases,
  max: MARKETING.journey.maxPhases,
} as const
export const JOURNEY_STEP_RANGE = {
  min: MARKETING.journey.minSteps,
  max: MARKETING.journey.maxSteps,
} as const

/**
 * HeimPath Pass price and duration, mirrored from the backend defaults.
 * Read through PASS_FALLBACK in passes.ts; index.html reads it at build time.
 */
export const PASS_PRICE_EUR = MARKETING.pass.priceEur
export const PASS_DURATION_MONTHS = MARKETING.pass.durationMonths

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

/**
 * Buying journey phases in order; keys match backend JourneyPhase values
 * (drift-guarded by tests/core/test_marketing_claims.py).
 */
export const MARKETING_JOURNEY_PHASES: readonly IJourneyPhase[] = MARKETING
  .journey.phases as IJourneyPhase[]

/** Labels of phases that only appear in investor (rent-out) journeys. */
export const INVESTOR_ONLY_PHASE_LABELS = MARKETING_JOURNEY_PHASES.filter(
  (phase) => phase.isInvestorOnly,
).map((phase) => phase.label)

/******************************************************************************
                              Display strings
******************************************************************************/

export const LAWS_LABEL = `${LAW_COUNT} German real estate laws`
export const GLOSSARY_LABEL = `${GLOSSARY_TERM_MINIMUM}+ German property terms`
export const ARTICLES_LABEL = `${ARTICLE_MINIMUM}+ in-depth guides`
export const STATES_LABEL = `All ${STATE_COUNT} German states`
/** "7" when min and max match, otherwise "5–7". */
function formatRange(range: { min: number; max: number }): string {
  return range.min === range.max
    ? String(range.min)
    : `${range.min}–${range.max}`
}

/** Buying plans now show steps only, e.g. "7 steps". */
export const JOURNEY_SUMMARY = `${formatRange(JOURNEY_STEP_RANGE)} steps`
