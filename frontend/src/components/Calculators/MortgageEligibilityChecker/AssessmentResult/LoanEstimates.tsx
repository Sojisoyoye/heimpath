/**
 * Loan Estimates
 * Max loan, recommended down payment, rate range and LTV.
 */

import { formatEur } from "@/common/utils"
import { CalculatorSubheading, ResultRows } from "../../common/CalculatorLayout"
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

/** Default component. Loan estimates as hairline rows. */
function LoanEstimates(props: Readonly<IProps>) {
  const { estimates } = props

  return (
    <div className="space-y-3">
      <CalculatorSubheading>Loan estimates</CalculatorSubheading>
      <ResultRows
        rows={[
          {
            label: "Max loan estimate",
            hint: "About 100 times what is left of your monthly income",
            value: formatEur(estimates.maxLoanEstimate),
          },
          {
            label: "Recommended down payment",
            value: `${estimates.recommendedDownPaymentPercent}%`,
          },
          {
            label: "Expected rate range",
            value: `${estimates.expectedRateMin}% – ${estimates.expectedRateMax}%`,
          },
          {
            label: "Loan-to-value ratio",
            value: `${(estimates.ltvRatio * 100).toFixed(1)}%`,
          },
        ]}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LoanEstimates }
