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

interface IStateContent {
  /** One or two sentences unique to the state, used in the intro. */
  highlight: string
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

const STATE_CONTENT: Record<string, IStateContent> = {
  BW: {
    highlight:
      "Stuttgart, Heidelberg and Freiburg have high property prices, so the 5% rate still adds up to large sums on a typical purchase.",
  },
  BY: {
    highlight:
      "Bavaria has never raised its rate: at 3.5% it is the lowest in Germany. Munich property prices are among the highest in Germany, though, so the absolute amount is often still large.",
  },
  BE: {
    highlight:
      "In Berlin, typical purchases are condominiums (Eigentumswohnungen) in older buildings.",
  },
  BB: {
    highlight:
      "Buyers priced out of Berlin often look at Potsdam and the commuter belt in Brandenburg, which has one of the highest rates in Germany.",
  },
  HB: {
    highlight:
      "Bremen raised its rate from 5.0% to 5.5% on 1 July 2025. Some older calculators still show the old rate.",
  },
  HH: {
    highlight:
      "Hamburg raised its rate from 4.5% to 5.5% at the start of 2023. Prices are among the highest in northern Germany.",
  },
  HE: {
    highlight:
      "Frankfurt's finance sector draws international buyers to Hesse, where the rate has been 6% since 2014.",
  },
  MV: {
    highlight:
      "Mecklenburg-Western Pomerania is popular for holiday homes on the Baltic coast. Rostock and Schwerin are its main city markets.",
  },
  NI: {
    highlight:
      "Lower Saxony's 5% rate is in the lower half of the range. Hanover, Brunswick and Osnabrück are the largest markets.",
  },
  NW: {
    highlight:
      "North Rhine-Westphalia has the largest population of any German state, covering Cologne, Düsseldorf and the Ruhr. Its rate is among the highest.",
  },
  RP: {
    highlight:
      "Rhineland-Palatinate's 5% rate applies in Mainz, the state capital, as well as Koblenz and Trier.",
  },
  SL: {
    highlight:
      "Saarland has some of the lowest property prices in western Germany, but one of the highest transfer tax rates.",
  },
  SN: {
    highlight:
      "Saxony raised its rate from 3.5% to 5.5% at the start of 2023. Leipzig and Dresden are its main markets.",
  },
  ST: {
    highlight:
      "Saxony-Anhalt has comparatively low prices. Halle (near Leipzig) and Magdeburg are its largest cities.",
  },
  SH: {
    highlight:
      "Schleswig-Holstein covers Kiel, Lübeck and the Hamburg commuter belt, and has one of the highest rates in Germany.",
  },
  TH: {
    highlight:
      "Thuringia cut its rate from 6.5% to 5.0% on 1 January 2024, one of the few reductions anywhere in Germany.",
  },
}

/******************************************************************************
                              Functions
******************************************************************************/

function getTransferTaxStateBySlug(
  slug: string,
): ITransferTaxState | undefined {
  return TRANSFER_TAX_STATES.find((s) => s.slug === slug)
}

function getStateContent(code: string): IStateContent {
  return STATE_CONTENT[code] ?? { highlight: "" }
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

export type { ITransferTaxState, IStateContent }
export {
  DEFAULT_STATE_CODE,
  TRANSFER_TAX_STATES,
  MIN_TRANSFER_TAX_RATE,
  MAX_TRANSFER_TAX_RATE,
  NOTARY_FEE_PERCENT,
  LAND_REGISTRY_FEE_PERCENT,
  AGENT_COMMISSION_PERCENT,
  getTransferTaxStateBySlug,
  getStateContent,
  transferTaxFor,
  cheapnessRank,
}
