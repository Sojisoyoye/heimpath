/**
 * Shared formatting utilities
 * Common formatters for dates, currencies, and percentages
 */

// ---------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------

/** The app shows money in English format: "€189,000", "−€89.17", "+€2". */
const MONEY_LOCALE = "en-IE"
/** A real minus sign (U+2212), not a hyphen. */
const MINUS_SIGN = "\u2212"

const EUR_WHOLE = new Intl.NumberFormat(MONEY_LOCALE, {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

const EUR_CENTS = new Intl.NumberFormat(MONEY_LOCALE, {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

interface IFormatMoneyOptions {
  /** Show cents. Only for the monthly breakdown; headline amounts have none. */
  cents?: boolean
  /** Prefix positive amounts with "+", for a monthly result after tax. */
  signed?: boolean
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
  const formatter = cents ? EUR_CENTS : EUR_WHOLE
  const body = formatter.format(Math.abs(amount))
  const roundsToZero = Math.round(Math.abs(amount) * (cents ? 100 : 1)) === 0
  if (roundsToZero || Number.isNaN(amount)) return body
  if (amount < 0) return `${MINUS_SIGN}${body}`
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

/** Percent formatter with 1 decimal place, English format ("3.7%"). */
export const PERCENT_FORMATTER = new Intl.NumberFormat("en-IE", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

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
  return new Date(dateStr).toLocaleDateString("en-US", options ?? defaults)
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
