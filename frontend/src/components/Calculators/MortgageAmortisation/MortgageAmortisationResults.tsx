/**
 * Mortgage Amortisation Results
 * The monthly payment, then the key loan figures as hairline rows.
 */

import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"

import { EUR_FORMATTER_0, PERCENT_FORMATTER } from "@/common/utils/formatters"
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

function getLtvDescription(
  t: TFunction<"calculators">,
  ltvRatio: number,
): string {
  if (ltvRatio < 60) return t("mortgage.results.ltvLow")
  if (ltvRatio <= 80) return t("mortgage.results.ltvStandard")
  return t("mortgage.results.ltvHigh")
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisationResults(props: Readonly<IProps>) {
  const { result, fixedRatePeriod } = props
  const { t } = useTranslation("calculators")
  const ltv = PERCENT_FORMATTER.format(result.ltvRatio / 100)

  return (
    <div className="space-y-6">
      <KeyNumberStrip
        data-testid="mortgage-key-numbers"
        numbers={[
          {
            label: t("mortgage.results.monthlyPayment"),
            value: CURRENCY.format(result.monthlyPayment),
            note: t("mortgage.results.perYear", {
              amount: CURRENCY.format(result.annualPayment),
            }),
          },
          {
            label: t("mortgage.results.totalInterest"),
            value: CURRENCY.format(result.totalInterestOverLife),
            note: t("mortgage.results.whileFixed", {
              amount: CURRENCY.format(result.totalInterestDuringFixed),
            }),
          },
          {
            label: t("mortgage.results.paidOff"),
            value: result.fullRepaymentDate,
            note: t("mortgage.results.afterYears", {
              years: result.yearsToFullRepayment,
            }),
          },
          {
            label: t("mortgage.results.loan"),
            value: CURRENCY.format(result.loanAmount),
            note: t("mortgage.results.ofPrice", { percent: ltv }),
          },
        ]}
      />
      <ResultRows
        rows={[
          {
            label: t("mortgage.results.ltv"),
            hint: getLtvDescription(t, result.ltvRatio),
            value: ltv,
          },
          {
            label: t("mortgage.results.leftToRefinance", {
              years: fixedRatePeriod,
            }),
            hint: t("mortgage.results.leftToRefinanceHint"),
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
