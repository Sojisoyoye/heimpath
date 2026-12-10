/**
 * Mortgage Amortisation Results
 * The monthly payment, then the key loan figures as hairline rows.
 */

import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import { PartnerCta } from "@/components/Partners"
import type { MortgageResult } from "@/models/mortgageAmortisation"
import { KeyNumberStrip, ResultRows } from "../common/CalculatorLayout"

interface IProps {
  result: MortgageResult
  fixedRatePeriod: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = EUR_FORMATTER_0

/******************************************************************************
                              Functions
******************************************************************************/

function getLtvDescription(ltvRatio: number): string {
  if (ltvRatio < 60) return "Below 60%: the lowest rate band"
  if (ltvRatio <= 80) return "60–80%: standard mortgage rates"
  return "Above 80%: banks usually charge more"
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisationResults(props: Readonly<IProps>) {
  const { result, fixedRatePeriod } = props

  return (
    <div className="space-y-6">
      <KeyNumberStrip
        data-testid="mortgage-key-numbers"
        numbers={[
          {
            label: "Monthly payment",
            value: CURRENCY.format(result.monthlyPayment),
            note: `${CURRENCY.format(result.annualPayment)} a year`,
          },
          {
            label: "Total interest",
            value: CURRENCY.format(result.totalInterestOverLife),
            note: `${CURRENCY.format(result.totalInterestDuringFixed)} while fixed`,
          },
          {
            label: "Paid off",
            value: result.fullRepaymentDate,
            note: `After ${result.yearsToFullRepayment} years`,
          },
          {
            label: "Loan",
            value: CURRENCY.format(result.loanAmount),
            note: `${result.ltvRatio.toFixed(1)}% of the price`,
          },
        ]}
      />
      <ResultRows
        rows={[
          {
            label: "Loan-to-value (LTV)",
            hint: getLtvDescription(result.ltvRatio),
            value: `${result.ltvRatio.toFixed(1)}%`,
          },
          {
            label: `Left to refinance after ${fixedRatePeriod} years`,
            hint: "You need follow-up financing (Anschlussfinanzierung) for this amount",
            value: CURRENCY.format(result.remainingBalanceAtFixedEnd),
            strong: true,
          },
        ]}
      />
      <PartnerCta
        category="mortgage"
        calculator="mortgage_amortisation"
        amount={result.loanAmount}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageAmortisationResults }
