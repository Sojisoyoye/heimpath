/**
 * A red flag's text in the reader's language.
 *
 * The API writes each flag in English and sends its figures in `values`, so
 * the app can show German flags too. English keeps the API's text. Flags
 * saved before `values` existed, and codes the app does not know, also keep
 * the API's text.
 */

import {
  formatMoney,
  formatNumber,
  formatRate,
} from "@/common/utils/formatters"
import type { Locale } from "@/i18n/locales"
import type { RedFlag } from "../types"
import type { EvaluateT } from "./translate"

/******************************************************************************
                              Constants
******************************************************************************/

type Formatter = (value: number) => string

const whole: Formatter = (value) => formatMoney(value)
const cents: Formatter = (value) => formatMoney(value, { cents: true })
const rate: Formatter = (value) => formatRate(value)

type FlagKey =
  | "negativeCashflow"
  | "highPriceFactor"
  | "aboveMarketPrice"
  | "rentAboveMarket"
  | "highNonAllocableCosts"
  | "overFinanced"
  | "reservesUnknown"

interface IFlagCopy {
  /** Key under redFlags.flags (camelCase: i18next reads "_" as a plural). */
  key: FlagKey
  /** How each figure in the detail is shown. */
  figures: Record<string, Formatter>
}

/** Per API flag code: its translation key and the figures its detail needs. */
const FLAGS: Record<string, IFlagCopy> = {
  negative_cashflow: {
    key: "negativeCashflow",
    figures: { monthly: whole, yearly: whole },
  },
  high_price_factor: {
    key: "highPriceFactor",
    figures: {
      factor: (value) => formatNumber(value, 1),
      yield: rate,
      threshold: (value) => formatNumber(value),
    },
  },
  above_market_price: {
    key: "aboveMarketPrice",
    figures: { price: whole, premium: rate, average: whole },
  },
  rent_above_market: {
    key: "rentAboveMarket",
    figures: { rent: cents, max: cents },
  },
  high_non_allocable_costs: {
    key: "highNonAllocableCosts",
    figures: { share: rate, monthly: whole },
  },
  over_financed: { key: "overFinanced", figures: { loan: rate } },
  reserves_unknown: { key: "reservesUnknown", figures: {} },
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * `t` with figures. The details use different placeholders per flag, which
 * the typed `t` cannot check for a key chosen at run time.
 */
function fillIn(
  t: EvaluateT,
  key: string,
  values: Record<string, string>,
): string {
  const translate = t as unknown as (
    key: string,
    options: Record<string, string>,
  ) => string
  return translate(key, values)
}

/** The flag with title, detail and ask in `locale`, where the app can. */
export function localizeFlag(
  flag: RedFlag,
  t: EvaluateT,
  locale: Locale,
): RedFlag {
  const copy = Object.hasOwn(FLAGS, flag.code) ? FLAGS[flag.code] : undefined
  if (locale === "en" || !copy) return flag
  const values = flag.values ?? {}
  const formatted: Record<string, string> = {}
  for (const [name, format] of Object.entries(copy.figures)) {
    const value = values[name]
    if (typeof value !== "number") return flag
    formatted[name] = format(value)
  }
  return {
    ...flag,
    title: t(`redFlags.flags.${copy.key}.title`),
    detail: fillIn(t, `redFlags.flags.${copy.key}.detail`, formatted),
    ask: t(`redFlags.flags.${copy.key}.ask`),
  }
}
