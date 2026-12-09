/**
 * Document Checklist
 * Documents a lender will ask for.
 */

import { FileText } from "lucide-react"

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
  return (
    <AdvisoryList
      title="Document Checklist"
      items={props.items}
      icon={FileText}
      itemIconClass="text-muted-foreground"
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DocumentChecklist }
