/**
 * Loan Commitment Step Content
 * Guidance on securing a binding mortgage offer (Darlehenszusage)
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function LoanCommitmentGuide(_props: Readonly<IProps>) {
  return <GuideCards guide="loanCommitmentGuide" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { LoanCommitmentGuide }
