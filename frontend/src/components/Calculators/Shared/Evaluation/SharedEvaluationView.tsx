/**
 * Shared Evaluation View
 * Property-level figures of a shared evaluation. The address, the owner's
 * income and tax rate, after-tax results and the yearly table are not part
 * of the public view.
 */

import { useTranslation } from "react-i18next"

import type { PropertyEvaluationPublic } from "@/models/propertyEvaluation"
import { SharedFieldGrid } from "../SharedFieldGrid"
import { buildEvaluationGroups } from "./evaluationFields"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  evaluation: PropertyEvaluationPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only evaluation summary. */
function SharedEvaluationView(props: Readonly<IProps>) {
  const { evaluation } = props
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-4">
      {buildEvaluationGroups(t, evaluation).map((group) => (
        <SharedFieldGrid
          key={group.title}
          title={group.title}
          fields={group.fields}
        />
      ))}
      <p className="text-xs text-muted-foreground">
        {t("sharedEvaluation.taxNote")}
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedEvaluationView }
