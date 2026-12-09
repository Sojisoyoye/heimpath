/**
 * Strengths And Improvements
 * Advice on strong and weak factors (owner's view only: the wording names
 * the applicant's inputs, so shared pages leave it out).
 */

import { AlertTriangle, CheckCircle2 } from "lucide-react"

import { AdvisoryList } from "./AdvisoryList"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  strengths: string[]
  improvements: string[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Strengths and areas for improvement. */
function StrengthsAndImprovements(props: Readonly<IProps>) {
  const { strengths, improvements } = props

  return (
    <>
      <AdvisoryList
        title="Strengths"
        items={strengths}
        icon={CheckCircle2}
        headingIconClass="text-green-600"
        itemIconClass="text-green-500"
      />
      <AdvisoryList
        title="Areas for Improvement"
        items={improvements}
        icon={AlertTriangle}
        headingIconClass="text-amber-600"
        itemIconClass="text-amber-500"
      />
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StrengthsAndImprovements }
