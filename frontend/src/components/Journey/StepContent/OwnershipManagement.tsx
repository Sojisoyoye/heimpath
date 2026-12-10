/**
 * Ownership Management Step Content
 * Guidance for setting up property management, condo admin, and maintenance
 */

import { useTranslation } from "react-i18next"

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"
import { PartnerReferralBanner } from "./PartnerReferralBanner"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipManagement(_props: Readonly<IProps>) {
  const { t } = useTranslation("stepGuides")

  return (
    <GuideCards guide="ownershipManagement">
      <PartnerReferralBanner
        partnerName="Myhammer"
        description={t("ownershipManagement.partner.description")}
        ctaLabel={t("ownershipManagement.partner.ctaLabel")}
        href="https://www.myhammer.de"
      />
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipManagement }
