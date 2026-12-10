/**
 * Saved ROI calculation, opened from a link (?tab=roi&saved=<id>).
 * The ROI calculator was merged into the property evaluation, so the saved
 * price and rent start a new evaluation.
 */

import { useState } from "react"
import { CalculatorService } from "@/services/CalculatorService"
import { SavedLinkNote, useSavedFromLink } from "../common/useSavedFromLink"
import { PropertyEvaluationCalculator } from "./PropertyEvaluationCalculator"
import type { PropertyEvaluationCalculatorProps } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps
  extends Pick<
    PropertyEvaluationCalculatorProps,
    "initialPurchasePrice" | "onStepChange"
  > {
  savedId: string
}

interface IPrefill {
  purchasePrice: number
  monthlyRent: number
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The evaluation, started from a saved ROI calculation. */
function SavedRoiEvaluation(props: Readonly<IProps>) {
  const { savedId, initialPurchasePrice, onStepChange } = props
  const [prefill, setPrefill] = useState<IPrefill | null>(null)

  const status = useSavedFromLink(
    savedId,
    CalculatorService.getROICalculation,
    (roi) =>
      setPrefill({
        purchasePrice: roi.purchasePrice,
        monthlyRent: roi.monthlyRent,
      }),
  )

  // The evaluation reads its starting numbers once, so wait for them.
  if (status === "loading") return <SavedLinkNote status={status} />

  return (
    <div className="space-y-6">
      <SavedLinkNote status={status} />
      <PropertyEvaluationCalculator
        initialPurchasePrice={prefill?.purchasePrice ?? initialPurchasePrice}
        initialMonthlyRent={prefill?.monthlyRent}
        onStepChange={onStepChange}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedRoiEvaluation }
