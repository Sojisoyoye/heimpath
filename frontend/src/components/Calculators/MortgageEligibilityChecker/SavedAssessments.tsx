/**
 * Saved Assessments
 * The user's saved financing assessments, each with opt-in sharing.
 */

import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { formatDate } from "@/common/utils/formatters"
import type { FinancingAssessmentSummary } from "@/models/calculator"
import { CalculatorSection } from "../common/CalculatorLayout"
import { DeleteSavedButton } from "../common/DeleteSavedButton"
import { ShareLinkControl } from "../common/ShareLink"
import { LikelihoodBadge } from "./AssessmentResult"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  assessments: FinancingAssessmentSummary[]
  onDelete: (id: string) => void
  isDeleting: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved assessments list. */
function SavedAssessments(props: Readonly<IProps>) {
  const { assessments, onDelete, isDeleting } = props
  const { t } = useTranslation("calculators")

  return (
    <CalculatorSection title={t("eligibility.saved.title")}>
      <ul className="border-t">
        {assessments.map((a) => {
          const label =
            a.name ||
            t("eligibility.saved.fallbackName", {
              amount: formatEur(a.maxLoanEstimate),
            })
          return (
            <li key={a.id} className="space-y-3 border-b py-4">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium">{label}</p>
                    <LikelihoodBadge
                      score={a.totalScore}
                      label={a.likelihoodLabel}
                      size="sm"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(a.createdAt, { dateStyle: "medium" })}
                  </p>
                </div>
                <DeleteSavedButton
                  itemLabel={label}
                  onDelete={() => onDelete(a.id)}
                  disabled={isDeleting}
                />
              </div>
              <ShareLinkControl
                kind="financing"
                recordId={a.id}
                shareId={a.shareId}
              />
            </li>
          )
        })}
      </ul>
    </CalculatorSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedAssessments }
