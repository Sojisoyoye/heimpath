/**
 * City buying guides (#318).
 *
 * Content lives in cityGuides.json so the Node build scripts (prerender.mjs,
 * scripts/generate-sitemap.mjs) can read the slug list without a TS loader.
 * Prices are rough asking-price ranges for existing apartments, reconciled from
 * several public sources; rent-cap status was checked against state
 * regulations. Update CITY_GUIDES_REVIEWED whenever the content is reviewed.
 *
 * The German text (task #323) lives in cityGuides.de.json, keyed by slug,
 * with the same text fields; numbers and codes come from cityGuides.json.
 * Keep both in step when the content changes.
 */

import type { Locale } from "@/i18n/locales"
import { getLocale } from "@/i18n/locales"
import germanGuides from "./cityGuides.de.json"
import rawGuides from "./cityGuides.json"

/******************************************************************************
                              Types
******************************************************************************/

interface INeighbourhood {
  name: string
  note: string
}

interface ICityGuide {
  slug: string
  name: string
  /** Two-letter state code, matches TRANSFER_TAX_STATES. */
  stateCode: string
  /** Typical asking price range for existing apartments, €/m². */
  pricePerSqm: { min: number; max: number }
  newBuildNote: string | null
  rentCap: {
    /** ISO date the current regulation ends, or null if unclear. */
    until: string | null
    summary: string
  }
  overview: string
  watchOut: string[]
  neighbourhoods: INeighbourhood[]
  erbbaurecht: string
}

/** The parts of a guide that are text, per language. */
type ICityGuideText = Pick<
  ICityGuide,
  "name" | "newBuildNote" | "overview" | "watchOut" | "neighbourhoods"
> & {
  rentCap: { summary: string }
  erbbaurecht: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CITY_GUIDES: readonly ICityGuide[] = rawGuides

const TRANSLATIONS: Partial<Record<Locale, Record<string, ICityGuideText>>> = {
  de: germanGuides,
}

/** ISO date the guide content was last reviewed. */
const CITY_GUIDES_REVIEWED = "2026-12-09"

/******************************************************************************
                              Functions
******************************************************************************/

function getCityGuideBySlug(slug: string): ICityGuide | undefined {
  return CITY_GUIDES.find((c) => c.slug === slug)
}

/** The guide with its text in `locale` (English when there is none). */
function localizeCityGuide(
  guide: ICityGuide,
  locale: Locale = getLocale(),
): ICityGuide {
  const text = TRANSLATIONS[locale]?.[guide.slug]
  if (!text) return guide
  return { ...guide, ...text, rentCap: { ...guide.rentCap, ...text.rentCap } }
}

/******************************************************************************
                              Export
******************************************************************************/

export type { ICityGuide, INeighbourhood }
export {
  CITY_GUIDES,
  CITY_GUIDES_REVIEWED,
  getCityGuideBySlug,
  localizeCityGuide,
}
