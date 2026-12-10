/**
 * Mortgage Eligibility Checker
 * Unified tool combining lender access overview (quick profile) and
 * numeric financing assessment (detailed).
 */

import { CalculatorSection } from "../common/CalculatorLayout"
import { DetailedAssessment } from "./DetailedAssessment"
import { QuickProfile } from "./QuickProfile"

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function MortgageEligibilityChecker() {
  return (
    <div className="space-y-12">
      <CalculatorSection
        flush
        title="Lender access"
        description="Answer three questions to see which kinds of lender are likely to finance you, and on what terms."
      >
        <QuickProfile />
      </CalculatorSection>

      <CalculatorSection
        title="Your financial assessment"
        description="Enter your finances for a score out of 100, a loan estimate and the documents to gather."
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
