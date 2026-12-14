/**
 * Translation resources, split per language via dynamic import() so visitors
 * only download the active language's JSON catalogues. English is the source;
 * every other language must have the same keys (a test checks).
 *
 * Add a namespace by creating locales/<lang>/<ns>.json for every language and
 * listing it in resources.en.ts, resources.de.ts and NAMESPACES below.
 */

import type { Locale } from "./locales"
import type { Resources } from "./resources.en"

export type { Resources }

export const DEFAULT_NS = "common"

export const NAMESPACES = [
  "advancedCalculators",
  "calculators",
  "auth",
  "common",
  "contract",
  "dashboard",
  "disclaimer",
  "documents",
  "errors",
  "evaluate",
  "guides",
  "landing",
  "learn",
  "legal",
  "notifications",
  "ownership",
  "plan",
  "portfolio",
  "pricing",
  "professionals",
  "settings",
  "shell",
  "stepGuides",
  "stepTools",
  "taxGuide",
  "tools",
  "viewing",
] as const satisfies readonly (keyof Resources)[]

export type LocaleResourceBundle = Record<string, Record<string, unknown>>

/** Dynamically import the JSON catalogues for a single language. */
export async function loadLocaleResources(
  locale: Locale,
): Promise<LocaleResourceBundle> {
  if (locale === "de") {
    const { deResources } = await import("./resources.de")
    return deResources
  }
  const { enResources } = await import("./resources.en")
  return enResources
}
