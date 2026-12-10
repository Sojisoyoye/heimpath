/**
 * Strengths And Improvements
 * Advice on strong and weak factors (owner's view only: the wording names
 * the applicant's inputs, so shared pages leave it out).
 */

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
      <AdvisoryList title="Strengths" items={strengths} />
      <AdvisoryList
        title="What would improve your chances"
        items={improvements}
      />
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StrengthsAndImprovements }
