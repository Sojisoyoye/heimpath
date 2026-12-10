/**
 * Document Checklist
 * Documents a lender will ask for.
 */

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
  return <AdvisoryList title="Documents to gather" items={props.items} />
}

/******************************************************************************
                              Export
******************************************************************************/

export { DocumentChecklist }
