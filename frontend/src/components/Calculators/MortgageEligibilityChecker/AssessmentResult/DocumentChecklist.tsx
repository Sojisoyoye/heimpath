/**
 * Document Checklist
 * Documents a lender will ask for.
 */

import { useTranslation } from "react-i18next"

import { AdvisoryList } from "./AdvisoryList"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  items: string[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Checklist of lender documents. */
function DocumentChecklist(props: Readonly<IProps>) {
  const { t } = useTranslation("calculators")
  return (
    <AdvisoryList
      title={t("eligibility.result.documents")}
      items={props.items}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DocumentChecklist }
