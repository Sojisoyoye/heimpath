/**
 * Shared formatting utilities
 * Common formatters for dates, currencies, and percentages
 */

import { getDateLocale, getNumberLocale } from "../../i18n/locales"

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

/** A real minus sign (U+2212), not a hyphen. */
const MINUS_SIGN = "\u2212"

/**
 * Money follows the active language (task #323): "€189,000" in English
 * (en-IE), "189.000 €" in German (de-DE). Formatters are cached per locale.
 */
const moneyFormatters = new Map<string, Intl.NumberFormat>()

function moneyFormatter(cents: boolean): Intl.NumberFormat {
  const locale = getNumberLocale()
  const key = `${locale}:${cents}`
  let formatter = moneyFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(
      locale,
      cents
        ? {
            style: "currency",
            currency: "EUR",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }
        : { style: "currency", currency: "EUR", maximumFractionDigits: 0 },
    )
    moneyFormatters.set(key, formatter)
  }
  return formatter
}

interface IFormatMoneyOptions {
  /** Show cents. Only for the monthly breakdown; headline amounts have none. */
  cents?: boolean
  /** Prefix positive amounts with "+", for a monthly result after tax. */
  signed?: boolean
}

/**
 * Round half away from zero (−0.5 → −1, 89.5 → 90), like the money formatter,
 * and never return −0. Every shown amount goes through this so the verdict,
 * the key numbers, the mobile bar and the breakdown always agree.
 */
export function roundHalfAway(value: number, decimals = 0): number {
  const factor = 10 ** decimals
  const rounded =
    (Math.sign(value) * Math.round(Math.abs(value) * factor)) / factor
  return rounded === 0 ? 0 : rounded
}

/** Whole euros, rounded the way they're shown: −89.5 → −90, −0.4 → 0. */
export function wholeEuros(value: number): number {
  return roundHalfAway(value)
}

/** Cents, rounded the way they're shown: −89.175 → −89.18. */
export function roundCents(value: number): number {
  return roundHalfAway(value, 2)
}

/**
 * Format an amount in EUR the one way the app shows money: "€189,000", no cents
 * unless asked, a real minus sign ("−€89") and, with `signed`, an explicit
 * "+" ("+€2"). Amounts that round to zero carry no sign.
 */
export function formatMoney(
  amount: number,
  options: IFormatMoneyOptions = {},
): string {
  const { cents = false, signed = false } = options
  const formatter = moneyFormatter(cents)
  if (Number.isNaN(amount)) return formatter.format(amount)
  const rounded = roundHalfAway(amount, cents ? 2 : 0)
  const body = formatter.format(Math.abs(rounded))
  if (rounded === 0) return body
  if (rounded < 0) return `${MINUS_SIGN}${body}`
  return signed ? `+${body}` : body
}

/** EUR formatter with no decimals ("€189,000"), for `.format()` call sites. */
export const EUR_FORMATTER_0 = {
  format: (amount: number) => formatMoney(amount),
}

/** EUR formatter with cents ("€89.17"), for `.format()` call sites. */
export const EUR_FORMATTER_2 = {
  format: (amount: number) => formatMoney(amount, { cents: true }),
}

// ---------------------------------------------------------------------------
// Percentages
// ---------------------------------------------------------------------------

const percentFormatters = new Map<string, Intl.NumberFormat>()

/** Percent formatter with 1 decimal place: "3.7%" (English), "3,7 %" (German). */
export const PERCENT_FORMATTER = {
  format: (value: number): string => {
    const locale = getNumberLocale()
    let formatter = percentFormatters.get(locale)
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
      percentFormatters.set(locale, formatter)
    }
    return formatter.format(value)
  },
}

const plainPercentFormatters = new Map<string, Intl.NumberFormat>()

/**
 * A rate given in percent, with only the decimals it has (up to 3), in the
 * active language: 3.5 -> "3.5%" / "3,5 %", 5 -> "5%" / "5 %".
 */
export function formatRate(percent: number): string {
  const locale = getNumberLocale()
  let formatter = plainPercentFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 3,
    })
    plainPercentFormatters.set(locale, formatter)
  }
  return formatter.format(percent / 100)
}

/**
 * A plain number in the active language: 400000 -> "400,000" / "400.000".
 * `decimals` fixes the number of decimals; without it, up to 3 are shown.
 */
export function formatNumber(value: number, decimals?: number): string {
  return value.toLocaleString(
    getNumberLocale(),
    decimals === undefined
      ? undefined
      : { minimumFractionDigits: decimals, maximumFractionDigits: decimals },
  )
}

// ---------------------------------------------------------------------------
// Function-form formatters (convenient for templates / PDF generation)
// ---------------------------------------------------------------------------

/** Format a date string for display. */
export function formatDate(
  dateStr?: string,
  options?: Intl.DateTimeFormatOptions,
  fallback = "Not set",
): string {
  if (!dateStr) return fallback
  const defaults: Intl.DateTimeFormatOptions = {
    month: "long",
    day: "numeric",
    year: "numeric",
  }
  return new Date(dateStr).toLocaleDateString(
    getDateLocale(),
    options ?? defaults,
  )
}

/** Format an amount as EUR with no decimals ("€189,000"), or `fallback` if missing. */
export function formatEur(amount?: number, fallback = "Not specified"): string {
  if (amount == null) return fallback
  return formatMoney(amount)
}

/** Format an amount as EUR with cents ("€89.17"). */
export function formatEur2(amount: number): string {
  return formatMoney(amount, { cents: true })
}

/** Format a whole-number percentage string (e.g. 3.57 -> "3.57%"). */
export function formatPct(value: number): string {
  return `${value.toFixed(2)}%`
}

/** Format a decimal as percentage string (e.g. 0.042 -> "4.20%"). */
export function formatPctFromDecimal(value: number): string {
  return `${(value * 100).toFixed(2)}%`
}

/** Format a number as a factor display (e.g. 33.2 -> "33.2x"). */
export function formatFactor(value: number): string {
  return `${value.toFixed(1)}x`
}

/**
 * Parse a positive float from a raw input string.
 * Strips locale separators (spaces, commas) while preserving the decimal point.
 * Returns 0 for non-positive, non-finite, or empty values.
 */
export function parsePosFloat(raw: string): number {
  const n = parseFloat(raw.replace(/[^\d.]/g, ""))
  return Number.isFinite(n) && n > 0 ? n : 0
}
