/**
 * Display text for one saved evaluation in "Your properties": the flat's
 * name, its meta line, the monthly verdict and the red-flag summary.
 */

import { TRANSFER_TAX_STATES } from "@/common/constants/grunderwerbsteuer"
import { formatMoney } from "@/common/utils"
import type { PropertyEvaluationSummary } from "@/models/propertyEvaluation"

/******************************************************************************
                              Constants
******************************************************************************/

/** Short English state names; long ones are abbreviated as Germans do. */
const STATE_SHORT: Record<string, string> = {
  NW: "NRW",
  BW: "Baden-Württemberg",
  MV: "Mecklenburg-Vorpommern",
}

const STATE_NAMES: Record<string, string> = Object.fromEntries(
  TRANSFER_TAX_STATES.map((s) => [s.code, STATE_SHORT[s.code] ?? s.nameEn]),
)

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
})

const LONG_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
})

/******************************************************************************
                              Types
******************************************************************************/

interface IFlagSummary {
  /** Number of high-risk flags shown (drives the red dot) */
  high: number
  /** "1 high risk, 2 more", "2 to check" or "Nothing flagged" */
  text: string
  /** Shorter text for the mobile row */
  shortText: string
  /** "2 more with the pass" when the free tier hides flags */
  hiddenText: string | null
}

/******************************************************************************
                              Functions
******************************************************************************/

/** The flat's name, else its address, else its price. */
function flatTitle(ev: PropertyEvaluationSummary): string {
  return (
    ev.name?.trim() ||
    ev.address?.trim() ||
    `Flat for ${formatMoney(ev.purchasePrice)}`
  )
}

/** "62 m² · Saxony · 9 Dec". */
function flatMeta(ev: PropertyEvaluationSummary): string {
  const parts: string[] = []
  if (ev.squareMeters) parts.push(`${Math.round(ev.squareMeters)} m²`)
  if (ev.stateCode && STATE_NAMES[ev.stateCode]) {
    parts.push(STATE_NAMES[ev.stateCode])
  }
  parts.push(SHORT_DATE.format(new Date(ev.createdAt)))
  return parts.join(" · ")
}

/** Signed monthly figure, "−€89" or "+€2". */
function monthlyText(ev: PropertyEvaluationSummary): string {
  return formatMoney(ev.cashflowAfterTax, { signed: true })
}

/** True when the flat costs the owner money every month. */
function isTopUp(ev: PropertyEvaluationSummary): boolean {
  return ev.cashflowAfterTax < 0
}

/** "You top up" or "Pays for itself". */
function monthlyVerdict(ev: PropertyEvaluationSummary): string {
  return isTopUp(ev) ? "You top up" : "Pays for itself"
}

/** "€57,777", "€0" when the figures give a negative amount, "–" if unknown. */
function cashText(ev: PropertyEvaluationSummary): string {
  if (ev.cashNeeded == null) return "–"
  return formatMoney(Math.max(0, ev.cashNeeded))
}

/** "3.7%". */
function yieldText(ev: PropertyEvaluationSummary): string {
  return `${ev.grossRentalYield.toFixed(1)}%`
}

/** Red-flag summary. Without the pass the counts cover the top flag only. */
function flagSummary(ev: PropertyEvaluationSummary): IFlagSummary {
  // Null counts: the row's figures could not be computed.
  if (ev.redFlagsTotal == null) {
    return { high: 0, text: "–", shortText: "–", hiddenText: null }
  }
  const high = ev.redFlagsHigh ?? 0
  const total = ev.redFlagsTotal
  const hidden = ev.redFlagsHidden ?? 0
  const others = total - high

  let text = "Nothing flagged"
  let shortText = "Nothing flagged"
  if (high > 0) {
    shortText = `${high} high risk`
    text = others > 0 ? `${shortText}, ${others} more` : shortText
  } else if (total > 0) {
    text = `${total} to check`
    shortText = text
  }

  return {
    high,
    text,
    shortText,
    hiddenText: hidden > 0 ? `${hidden} more with the pass` : null,
  }
}

/** "4 flats checked. The last one on 9 December." */
function checkedSentence(evaluations: PropertyEvaluationSummary[]): string {
  const count = evaluations.length
  const latest = Math.max(
    ...evaluations.map((ev) => new Date(ev.createdAt).getTime()),
  )
  const noun = count === 1 ? "flat" : "flats"
  if (count === 0) return `0 ${noun} checked.`
  return `${count} ${noun} checked. The last one on ${LONG_DATE.format(new Date(latest))}.`
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IFlagSummary }
export {
  cashText,
  checkedSentence,
  flagSummary,
  flatMeta,
  flatTitle,
  isTopUp,
  monthlyText,
  monthlyVerdict,
  yieldText,
}
