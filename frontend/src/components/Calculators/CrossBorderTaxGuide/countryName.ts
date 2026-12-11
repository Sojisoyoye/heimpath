/**
 * Country name in the site language. English keeps the guide's own names
 * ("Turkey"); other languages use Intl.DisplayNames ("Türkei").
 */

import type { ICountryTaxData } from "./types"

/** Display name of a guide country in `language` (an i18next language). */
export function countryName(
  country: ICountryTaxData,
  language: string,
): string {
  if (language.startsWith("en")) return country.name
  try {
    return (
      new Intl.DisplayNames([language], { type: "region" }).of(country.code) ??
      country.name
    )
  } catch {
    return country.name
  }
}
