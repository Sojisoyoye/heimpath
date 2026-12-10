/**
 * Supported languages and how the app picks one (task #323).
 *
 * Pure module with no i18next or JSON imports, so formatters and Node-side
 * tests can read the current locale without loading translations.
 *
 * Resolution order:
 * 1. A /de URL prefix (public pages are indexed per language).
 * 2. On public pages without a prefix: English, because the URL decides.
 * 3. In the app: the saved account language, then the language saved on
 *    this device, then the browser's languages, then English.
 */

/******************************************************************************
                              Types
******************************************************************************/

export const SUPPORTED_LOCALES = ["en", "de"] as const

export type Locale = (typeof SUPPORTED_LOCALES)[number]

export interface IResolveLocaleInput {
  pathname: string
  /** True for public, indexable pages where the URL alone decides. */
  isPublicPage?: boolean
  /** The account's preferred language, when logged in. */
  saved?: string | null
  /** The language picked on this device (local storage). */
  device?: string | null
  /** navigator.languages, most preferred first. */
  browser?: readonly string[]
}

/******************************************************************************
                              Constants
******************************************************************************/

export const DEFAULT_LOCALE: Locale = "en"

/** Key for the language picked on this device. */
export const LOCALE_STORAGE_KEY = "heimpath.locale"

/**
 * Intl locales per language. English keeps today's formats: money and
 * percentages as en-IE ("€189,000", "3.7%"), dates as en-US
 * ("December 10, 2026"). German uses de-DE ("189.000 €", "10. Dezember 2026").
 */
const NUMBER_LOCALE: Record<Locale, string> = { en: "en-IE", de: "de-DE" }
const DATE_LOCALE: Record<Locale, string> = { en: "en-US", de: "de-DE" }

/******************************************************************************
                              Functions
******************************************************************************/

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  )
}

/** The language of a browser tag such as "de-AT" or "en_GB", if supported. */
export function toLocale(tag: string | null | undefined): Locale | undefined {
  const base = tag?.trim().toLowerCase().split(/[-_]/)[0]
  return isLocale(base) ? base : undefined
}

/** The locale named by a /de prefix, if any ("/de", "/de/tools"). */
export function localeFromPath(pathname: string): Locale | undefined {
  const first = pathname.split("/")[1]
  return first && first !== DEFAULT_LOCALE && isLocale(first)
    ? first
    : undefined
}

/** The path without its locale prefix ("/de/tools" -> "/tools"). */
export function stripLocalePrefix(pathname: string): string {
  const locale = localeFromPath(pathname)
  if (!locale) return pathname
  const rest = pathname.slice(locale.length + 1)
  return rest === "" ? "/" : rest
}

/** The path for a locale ("/tools", "de" -> "/de/tools"). */
export function localizedPath(pathname: string, locale: Locale): string {
  const bare = stripLocalePrefix(pathname)
  if (locale === DEFAULT_LOCALE) return bare
  return bare === "/" ? `/${locale}` : `/${locale}${bare}`
}

export function resolveLocale(input: IResolveLocaleInput): Locale {
  const fromPath = localeFromPath(input.pathname)
  if (fromPath) return fromPath
  if (input.isPublicPage) return DEFAULT_LOCALE
  return (
    toLocale(input.saved) ??
    toLocale(input.device) ??
    input.browser?.map(toLocale).find((l) => l !== undefined) ??
    DEFAULT_LOCALE
  )
}

/******************************************************************************
                              Current locale
******************************************************************************/

let current: Locale = DEFAULT_LOCALE

/** The active language. Set by the i18n setup when the language changes. */
export function getLocale(): Locale {
  return current
}

export function setCurrentLocale(locale: Locale): void {
  current = locale
}

export function getNumberLocale(locale: Locale = current): string {
  return NUMBER_LOCALE[locale]
}

export function getDateLocale(locale: Locale = current): string {
  return DATE_LOCALE[locale]
}
