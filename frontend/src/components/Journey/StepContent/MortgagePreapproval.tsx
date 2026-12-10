/**
 * Mortgage Preapproval Step Content
 * Guidance for getting a mortgage pre-approval in Germany
 */

import { useTranslation } from "react-i18next"

import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"
import { PartnerReferralBanner } from "./PartnerReferralBanner"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgagePreapproval(_props: Readonly<IProps>) {
  const { t } = useTranslation("stepGuides")

  return (
    <GuideCards
      guide="mortgagePreapproval"
      ctas={{ getPreapproval: GUIDE_CTAS.mortgageCalculator }}
    >
      <PartnerReferralBanner
        partnerName="Hypofriend"
        description={t("mortgagePreapproval.partner.description")}
        ctaLabel={t("mortgagePreapproval.partner.ctaLabel")}
        href="https://www.hypofriend.de"
      />
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgagePreapproval }
