/**
 * Shared Ownership Unavailable
 * Shown instead of a shared comparison while the advanced calculators
 * feature flag is off. Makes no API call.
 */

import { useTranslation } from "react-i18next"

import { SharedResultCta } from "../SharedResultCta"
import { SharedResultPage } from "../SharedResultPage"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Not available" page with a generic CTA. */
function SharedOwnershipUnavailable() {
  const { t } = useTranslation("ownership")
  return (
    <SharedResultPage
      status="unavailable"
      title={t("shared.titleFallback")}
      kindLabel={t("shared.kindLabel")}
      disclaimerVariant="tax"
      cta={<SharedResultCta />}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipUnavailable }
