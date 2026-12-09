import type { ReactNode } from "react"

import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  title: string
  description: string
  children: ReactNode
  /** RDG/StBerG disclaimer flavour for this tool's results. */
  disclaimerVariant: LegalDisclaimerVariant
}

/******************************************************************************
                              Components
******************************************************************************/

/** Page layout for individual tool pages with an h1 heading and description. */
function ToolsPageLayout(props: Readonly<IProps>) {
  const { title, description, children, disclaimerVariant } = props

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
      <LegalDisclaimer variant={disclaimerVariant} />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ToolsPageLayout }
