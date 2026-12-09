/**
 * Shared Ownership Content
 * Loads a shared ownership comparison and renders its public page.
 */

import { isValidShareId } from "@/common/utils/shareLinks"
import { useOwnershipComparisonByShareId } from "@/hooks/queries/useCalculatorQueries"
import { SharedResultCta } from "../SharedResultCta"
import { SharedResultPage } from "../SharedResultPage"
import { getSharedStatus } from "../sharedStatus"
import { SharedOwnershipView } from "./SharedOwnershipView"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  shareId: string
}

/******************************************************************************
                              Constants
******************************************************************************/

export const OWNERSHIP_KIND_LABEL = "ownership comparison"
export const OWNERSHIP_TITLE_FALLBACK = "GmbH vs. Private Ownership Comparison"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared comparison page (flag on only). */
function SharedOwnershipContent(props: Readonly<IProps>) {
  const { shareId } = props
  const isValidId = isValidShareId(shareId)
  const query = useOwnershipComparisonByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || OWNERSHIP_TITLE_FALLBACK}
      kindLabel={OWNERSHIP_KIND_LABEL}
      createdAt={data?.createdAt}
      disclaimerVariant="tax"
      onRetry={() => query.refetch()}
      cta={
        <SharedResultCta
          heading="Compare ownership structures on HeimPath"
          description="Model GmbH vs. private ownership for your own portfolio and save the results."
          calculatorTab="ownership"
        />
      }
    >
      {data && <SharedOwnershipView comparison={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipContent }
