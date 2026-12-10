/**
 * Mortgage Eligibility Checker
 * Unified tool combining lender access overview (quick profile) and
 * numeric financing assessment (detailed).
 */

import { useTranslation } from "react-i18next"

import { CalculatorSection } from "../common/CalculatorLayout"
import { DetailedAssessment } from "./DetailedAssessment"
import { QuickProfile } from "./QuickProfile"

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function MortgageEligibilityChecker() {
  const { t } = useTranslation("calculators")
  return (
    <div className="space-y-12">
      <CalculatorSection
        flush
        title={t("eligibility.lenderSection")}
        description={t("eligibility.lenderDescription")}
      >
        <QuickProfile />
      </CalculatorSection>

      <CalculatorSection
        title={t("eligibility.assessmentSection")}
        description={t("eligibility.assessmentDescription")}
      >
        <DetailedAssessment />
      </CalculatorSection>
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { MortgageEligibilityChecker }
