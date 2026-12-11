/**
 * Formatting helpers for the advanced calculators (namespace
 * `advancedCalculators`). They follow the active language like the shared
 * formatters, for the few formats those do not cover.
 */

import type { TFunction } from "i18next"

import { getNumberLocale } from "@/i18n/locales"

/** `t` bound to the advancedCalculators namespace. */
export type AdvancedT = TFunction<"advancedCalculators">

/** A fraction as a percentage with fixed decimals: 0.0425 -> "4.25%" / "4,25 %". */
export function formatPercentFixed(fraction: number, decimals: number): string {
  return new Intl.NumberFormat(getNumberLocale(), {
    style: "percent",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(fraction)
}

/** Euros with fixed decimals: 12.3456 -> "€12.3456" / "12,3456 €". */
export function formatEuroFixed(amount: number, decimals: number): string {
  return new Intl.NumberFormat(getNumberLocale(), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
}

/** Chart axis tick in thousands: 12000 -> "12k" / "12 Tsd.", 800 -> "800". */
export function formatThousandsTick(t: AdvancedT, value: number): string {
  if (value >= 1000) {
    return t("shared.axisThousands", { value: Math.round(value / 1000) })
  }
  return String(value)
}
