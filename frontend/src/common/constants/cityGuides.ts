/**
 * City buying guides (#318).
 *
 * Content lives in cityGuides.json so the Node build scripts (prerender.mjs,
 * scripts/generate-sitemap.mjs) can read the slug list without a TS loader.
 * Prices are rough asking-price ranges for existing flats, reconciled from
 * several public sources; rent-cap status was checked against state
 * regulations. Update CITY_GUIDES_REVIEWED whenever the content is reviewed.
 */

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
  /** Typical asking price range for existing flats, €/m². */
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

/******************************************************************************
                              Constants
******************************************************************************/

const CITY_GUIDES: readonly ICityGuide[] = rawGuides

/** ISO date the guide content was last reviewed. */
const CITY_GUIDES_REVIEWED = "2026-12-09"

/******************************************************************************
                              Functions
******************************************************************************/

function getCityGuideBySlug(slug: string): ICityGuide | undefined {
  return CITY_GUIDES.find((c) => c.slug === slug)
}

/******************************************************************************
                              Export
******************************************************************************/

export type { ICityGuide, INeighbourhood }
export { CITY_GUIDES, CITY_GUIDES_REVIEWED, getCityGuideBySlug }
