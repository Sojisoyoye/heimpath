/**
 * Shared Ownership Content
 * Loads a shared ownership comparison and renders its public page.
 */

import { useTranslation } from "react-i18next"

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
                              Components
******************************************************************************/

/** Default component. Shared comparison page (flag on only). */
function SharedOwnershipContent(props: Readonly<IProps>) {
  const { shareId } = props
  const isValidId = isValidShareId(shareId)
  const query = useOwnershipComparisonByShareId(isValidId ? shareId : "")
  const { data } = query
  const { t } = useTranslation("ownership")

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || t("shared.titleFallback")}
      kindLabel={t("shared.kindLabel")}
      createdAt={data?.createdAt}
      disclaimerVariant="tax"
      onRetry={() => query.refetch()}
      cta={<SharedResultCta />}
    >
      {data && <SharedOwnershipView comparison={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedOwnershipContent }
