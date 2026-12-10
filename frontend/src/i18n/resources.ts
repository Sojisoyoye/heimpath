/**
 * Translation resources, bundled so the first render (and the build-time
 * prerender) never waits for a download. English is the source; every other
 * language must have the same keys (a test checks).
 *
 * Add a namespace by creating locales/<lang>/<ns>.json for every language and
 * listing it here.
 */

import type { Locale } from "./locales"
import deCommon from "./locales/de/common.json"
import enCommon from "./locales/en/common.json"

export const DEFAULT_NS = "common"

export const resources = {
  en: { common: enCommon },
  de: { common: deCommon },
} as const satisfies Record<Locale, Record<string, unknown>>

export type Resources = (typeof resources)["en"]
