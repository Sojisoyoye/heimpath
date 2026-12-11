/**
 * Translated recommendation of an ownership comparison. The API returns one
 * of three fixed English sentences; known ones are shown in the site
 * language, anything else as returned.
 */

import type { TFunction } from "i18next"

/******************************************************************************
                              Constants
******************************************************************************/

/** API sentence -> key under `recommendations` in ownership.json. */
const RECOMMENDATION_KEYS = {
  "GmbH structure is more tax-efficient for your scenario": "gmbh",
  "Private ownership is more tax-efficient for your scenario": "private",
  "Both structures yield similar results": "similar",
} as const

type RecommendationText = keyof typeof RECOMMENDATION_KEYS

/******************************************************************************
                              Functions
******************************************************************************/

function isKnownRecommendation(text: string): text is RecommendationText {
  return Object.hasOwn(RECOMMENDATION_KEYS, text)
}

/** The recommendation in the site language. */
export function recommendationText(
  t: TFunction<"ownership">,
  text: string,
): string {
  return isKnownRecommendation(text)
    ? t(`recommendations.${RECOMMENDATION_KEYS[text]}`)
    : text
}
