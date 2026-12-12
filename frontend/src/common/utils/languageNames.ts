/**
 * Names of spoken languages (task #323).
 *
 * The API sends ISO 639-1 codes ("de", "en", "hi"); these helpers show them
 * in the app's language: "German, English, Hindi" or "Deutsch, Englisch,
 * Hindi". Values that are not codes (old free-text entries the migration kept
 * as written) are shown unchanged.
 */

import { getLocale, type Locale } from "../../i18n/locales"

/** The fixed list offered in the admin form, in display order. */
export const SPOKEN_LANGUAGE_CODES = [
  "de",
  "en",
  "fr",
  "es",
  "it",
  "pt",
  "nl",
  "pl",
  "cs",
  "sk",
  "hu",
  "ro",
  "bg",
  "hr",
  "sr",
  "sq",
  "el",
  "ru",
  "uk",
  "tr",
  "ar",
  "he",
  "fa",
  "hi",
  "ur",
  "bn",
  "zh",
  "ja",
  "ko",
  "vi",
  "th",
  "id",
  "sv",
  "da",
  "no",
  "fi",
] as const

const LANGUAGE_CODE = /^[a-z]{2}$/
const displayNames = new Map<Locale, Intl.DisplayNames>()

function namesFor(locale: Locale): Intl.DisplayNames {
  let names = displayNames.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "language" })
    displayNames.set(locale, names)
  }
  return names
}

/** "Deutsch" for "de" in German; anything that is not a code, unchanged. */
export function languageName(code: string, locale: Locale = getLocale()) {
  if (!LANGUAGE_CODE.test(code)) return code
  try {
    return namesFor(locale).of(code) ?? code
  } catch {
    return code
  }
}

/** "Deutsch, Englisch, Hindi": the names, in the given order. */
export function formatLanguages(
  codes: readonly string[],
  locale: Locale = getLocale(),
) {
  return codes.map((code) => languageName(code, locale)).join(", ")
}

/** Codes sorted by their name in ``locale``, for pickers and filters. */
export function sortByLanguageName(
  codes: readonly string[],
  locale: Locale = getLocale(),
) {
  const collator = new Intl.Collator(locale)
  return [...codes].sort((a, b) =>
    collator.compare(languageName(a, locale), languageName(b, locale)),
  )
}
