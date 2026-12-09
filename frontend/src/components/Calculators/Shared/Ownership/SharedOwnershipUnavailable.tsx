/**
 * Shared Ownership Unavailable
 * Shown instead of a shared comparison while the advanced calculators
 * feature flag is off. Makes no API call.
 */

import { SharedResultCta } from "../SharedResultCta"
import { SharedResultPage } from "../SharedResultPage"
import {
  OWNERSHIP_KIND_LABEL,
  OWNERSHIP_TITLE_FALLBACK,
} from "./SharedOwnershipContent"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Not available" page with a generic CTA. */
function SharedOwnershipUnavailable() {
  return (
    <SharedResultPage
      status="unavailable"
      title={OWNERSHIP_TITLE_FALLBACK}
      kindLabel={OWNERSHIP_KIND_LABEL}
      disclaimerVariant="tax"
      cta={
        <SharedResultCta
          heading="Explore HeimPath's property calculators"
          description="Work out buying costs, evaluate a property and check your mortgage eligibility."
        />
      }
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipUnavailable }
