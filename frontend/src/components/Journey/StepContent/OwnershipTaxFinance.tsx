/**
 * Ownership Tax & Finance Step Content
 * Guidance for property tax registration, mortgage tracking, and tax filing
 */

import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipTaxFinance(_props: Readonly<IProps>) {
  return (
    <GuideCards
      guide="ownershipTaxFinance"
      ctas={{ grundsteuer: GUIDE_CTAS.taxAdvisor }}
    >
      <LegalDisclaimer variant="tax" layout="compact" />
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipTaxFinance }
