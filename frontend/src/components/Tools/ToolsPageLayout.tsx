import type { ReactNode } from "react"

import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
import {
  CalculatorLayout,
  type CalculatorWidth,
} from "@/components/Calculators/common/CalculatorLayout"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  title: string
  description: string
  children: ReactNode
  /**
   * RDG/StBerG disclaimer flavour for this tool's results. Leave it out when
   * the tool renders the disclaimer itself.
   */
  disclaimerVariant?: LegalDisclaimerVariant
  /** Hide the h1 and description (e.g. once a result has its own h1). */
  showHeader?: boolean
  /** Column width, as in the in-app calculators. */
  width?: CalculatorWidth
}

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Page layout for individual tool pages: the same centred calculator column
 * as the in-app calculators, with an h1 and one line of description.
 */
function ToolsPageLayout(props: Readonly<IProps>) {
  const {
    title,
    description,
    children,
    disclaimerVariant,
    showHeader = true,
    width,
  } = props

  return (
    <CalculatorLayout
      title={showHeader ? title : undefined}
      description={description}
      width={width}
      footer={
        disclaimerVariant && <LegalDisclaimer variant={disclaimerVariant} />
      }
    >
      {children}
    </CalculatorLayout>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ToolsPageLayout }
