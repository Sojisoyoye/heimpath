/**
 * Strengths And Improvements
 * Advice on strong and weak factors (owner's view only: the wording names
 * the applicant's inputs, so shared pages leave it out).
 */

import { useTranslation } from "react-i18next"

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
  const { t } = useTranslation("calculators")

  return (
    <>
      <AdvisoryList
        title={t("eligibility.result.strengths")}
        items={strengths}
      />
      <AdvisoryList
        title={t("eligibility.result.improvements")}
        items={improvements}
      />
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StrengthsAndImprovements }
