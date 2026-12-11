/**
 * Display text for one saved evaluation in "Your properties": the apartment's
 * name, its meta line, the monthly verdict and the red-flag summary.
 */

import { TRANSFER_TAX_STATES } from "@/common/constants/grunderwerbsteuer"
import { formatMoney } from "@/common/utils"
import { PERCENT_FORMATTER } from "@/common/utils/formatters"
import { i18next } from "@/i18n"
import { getDateLocale, getLocale } from "@/i18n/locales"
import type { PropertyEvaluationSummary } from "@/models/propertyEvaluation"

/******************************************************************************
                              Constants
******************************************************************************/

/** Short state names; long ones are abbreviated as Germans do. */
const STATE_SHORT: Record<string, string> = {
  NW: "NRW",
  BW: "Baden-Württemberg",
  MV: "Mecklenburg-Vorpommern",
}

/** State names per language: English names in English, German ones otherwise. */
const STATE_NAMES: Record<"en" | "de", Record<string, string>> = {
  en: Object.fromEntries(
    TRANSFER_TAX_STATES.map((s) => [s.code, STATE_SHORT[s.code] ?? s.nameEn]),
  ),
  de: Object.fromEntries(
    TRANSFER_TAX_STATES.map((s) => [s.code, STATE_SHORT[s.code] ?? s.name]),
  ),
}

/** English keeps its day-month dates ("9 Dec"); other languages use their own. */
function dateLocale(): string {
  return getLocale() === "en" ? "en-GB" : getDateLocale()
}

function shortDate(value: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    day: "numeric",
    month: "short",
  }).format(new Date(value))
}

function longDate(value: number): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    day: "numeric",
    month: "long",
  }).format(new Date(value))
}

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

/** The apartment's name, else its address, else its price. */
function flatTitle(ev: PropertyEvaluationSummary): string {
  return (
    ev.name?.trim() ||
    ev.address?.trim() ||
    i18next.t("dashboard:row.flatFor", {
      price: formatMoney(ev.purchasePrice),
    })
  )
}

/** "62 m² · Saxony · 9 Dec". */
function flatMeta(ev: PropertyEvaluationSummary): string {
  const parts: string[] = []
  if (ev.squareMeters) parts.push(`${Math.round(ev.squareMeters)} m²`)
  const stateNames = STATE_NAMES[getLocale()]
  if (ev.stateCode && stateNames[ev.stateCode]) {
    parts.push(stateNames[ev.stateCode])
  }
  parts.push(shortDate(ev.createdAt))
  return parts.join(" · ")
}

/** Signed monthly figure, "−€89" or "+€2". */
function monthlyText(ev: PropertyEvaluationSummary): string {
  return formatMoney(ev.cashflowAfterTax, { signed: true })
}

/** True when the apartment costs the owner money every month. */
function isTopUp(ev: PropertyEvaluationSummary): boolean {
  return ev.cashflowAfterTax < 0
}

/** "You top up" or "Pays for itself". */
function monthlyVerdict(ev: PropertyEvaluationSummary): string {
  return isTopUp(ev)
    ? i18next.t("dashboard:row.topUp")
    : i18next.t("dashboard:row.paysForItself")
}

/** "€57,777", "€0" when the figures give a negative amount, "–" if unknown. */
function cashText(ev: PropertyEvaluationSummary): string {
  if (ev.cashNeeded == null) return "–"
  return formatMoney(Math.max(0, ev.cashNeeded))
}

/** "3.7%". */
function yieldText(ev: PropertyEvaluationSummary): string {
  // Round as before (toFixed) so English output stays "3.7%".
  return PERCENT_FORMATTER.format(Number(ev.grossRentalYield.toFixed(1)) / 100)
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

  let text = i18next.t("dashboard:flags.nothing")
  let shortText = text
  if (high > 0) {
    shortText = i18next.t("dashboard:flags.highRisk", { count: high })
    text =
      others > 0
        ? i18next.t("dashboard:flags.withMore", { text: shortText, others })
        : shortText
  } else if (total > 0) {
    text = i18next.t("dashboard:flags.toCheck", { total })
    shortText = text
  }

  return {
    high,
    text,
    shortText,
    hiddenText:
      hidden > 0 ? i18next.t("dashboard:flags.hidden", { hidden }) : null,
  }
}

/** "4 apartments checked. The last one on 9 December." */
function checkedSentence(evaluations: PropertyEvaluationSummary[]): string {
  const count = evaluations.length
  const latest = Math.max(
    ...evaluations.map((ev) => new Date(ev.createdAt).getTime()),
  )
  if (count === 0) return i18next.t("dashboard:checkedNone")
  return i18next.t("dashboard:checked", { count, date: longDate(latest) })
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
