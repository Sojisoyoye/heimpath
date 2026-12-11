/**
 * Grunderwerbsteuer (real estate transfer tax) by federal state.
 *
 * Single source of truth for state rates. The raw data lives in
 * transferTaxStates.json so that the Node build scripts (prerender.mjs,
 * scripts/generate-sitemap.mjs) can read the same slug list without a TS
 * loader. Rates verified against public state tables in December 2026.
 */

import rawStates from "./transferTaxStates.json"

/******************************************************************************
                              Types
******************************************************************************/

interface ITransferTaxState {
  /** Two-letter state code used across the app (e.g. "BY"). */
  code: string
  /** URL slug for /tools/grunderwerbsteuer/$state. */
  slug: string
  /** German state name. */
  name: string
  /** English state name. */
  nameEn: string
  capital: string
  /** Current rate in percent. */
  rate: number
  /** ISO date the current rate took effect, or null if never changed. */
  since: string | null
  /** Rate before the current one, or null if never changed. */
  previousRate: number | null
}

/******************************************************************************
                              Constants
******************************************************************************/

const TRANSFER_TAX_STATES: readonly ITransferTaxState[] = rawStates

/**
 * State preselected in calculators and previews when nothing else (a prefill,
 * a listing, a saved value) names one. Berlin, the most searched market.
 */
const DEFAULT_STATE_CODE = "BE"

const MIN_TRANSFER_TAX_RATE = Math.min(...rawStates.map((s) => s.rate))
const MAX_TRANSFER_TAX_RATE = Math.max(...rawStates.map((s) => s.rate))

/** Typical buyer-side costs on top of the transfer tax, in percent. */
const NOTARY_FEE_PERCENT = 1.5
const LAND_REGISTRY_FEE_PERCENT = 0.5
const AGENT_COMMISSION_PERCENT = 3.57

/******************************************************************************
                              Functions
******************************************************************************/

function getTransferTaxStateBySlug(
  slug: string,
): ITransferTaxState | undefined {
  return TRANSFER_TAX_STATES.find((s) => s.slug === slug)
}

/** Transfer tax in euros for a given price and rate (percent). */
function transferTaxFor(price: number, ratePercent: number): number {
  return Math.round(price * (ratePercent / 100))
}

/** 1-based rank from cheapest; states with equal rates share a rank. */
function cheapnessRank(rate: number): number {
  return TRANSFER_TAX_STATES.filter((s) => s.rate < rate).length + 1
}

/******************************************************************************
                              Export
******************************************************************************/

export type { ITransferTaxState }
export {
  DEFAULT_STATE_CODE,
  TRANSFER_TAX_STATES,
  MIN_TRANSFER_TAX_RATE,
  MAX_TRANSFER_TAX_RATE,
  NOTARY_FEE_PERCENT,
  LAND_REGISTRY_FEE_PERCENT,
  AGENT_COMMISSION_PERCENT,
  getTransferTaxStateBySlug,
  transferTaxFor,
  cheapnessRank,
}
