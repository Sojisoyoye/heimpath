/**
 * Loan Estimates
 * Max loan, recommended down payment, rate range and LTV.
 */

import { formatEur } from "@/common/utils"
import { EstimateTile } from "./EstimateTile"
import type { ILoanEstimates } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  estimates: ILoanEstimates
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Grid of loan estimate tiles. */
function LoanEstimates(props: Readonly<IProps>) {
  const { estimates } = props

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium">Loan Estimates</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <EstimateTile
          label="Max Loan Estimate"
          value={formatEur(estimates.maxLoanEstimate)}
        />
        <EstimateTile
          label="Recommended Down Payment"
          value={`${estimates.recommendedDownPaymentPercent}%`}
        />
        <EstimateTile
          label="Expected Rate Range"
          value={`${estimates.expectedRateMin}% – ${estimates.expectedRateMax}%`}
        />
        <EstimateTile
          label="Loan-to-Value Ratio"
          value={`${(estimates.ltvRatio * 100).toFixed(1)}%`}
        />
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LoanEstimates }
