/**
 * Loan Estimates
 * Max loan, recommended down payment, rate range and LTV.
 */

import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { formatRate, PERCENT_FORMATTER } from "@/common/utils/formatters"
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
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-3">
      <CalculatorSubheading>
        {t("eligibility.result.loanEstimates")}
      </CalculatorSubheading>
      <ResultRows
        rows={[
          {
            label: t("eligibility.result.maxLoanEstimate"),
            hint: t("eligibility.result.maxLoanEstimateHint"),
            value: formatEur(estimates.maxLoanEstimate),
          },
          {
            label: t("eligibility.result.recommendedDownPayment"),
            value: formatRate(estimates.recommendedDownPaymentPercent),
          },
          {
            label: t("eligibility.result.expectedRateRange"),
            value: `${formatRate(estimates.expectedRateMin)} – ${formatRate(estimates.expectedRateMax)}`,
          },
          {
            label: t("eligibility.result.ltv"),
            value: PERCENT_FORMATTER.format(estimates.ltvRatio),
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
