/**
 * Financing Section
 * Inputs for loan settings with optional 110% financing (acquisition costs included)
 */

import { useTranslation } from "react-i18next"
import { EUR_FORMATTER_2 as CURRENCY_FORMATTER } from "@/common/utils/formatters"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormRow } from "../../common/FormRow"
import type { FinancingInputs } from "../types"
import { InputSection, SummaryRows } from "./InputSection"

interface IProps {
  values: FinancingInputs
  purchasePrice: number
  totalInvestment: number
  onChange: (updates: Partial<FinancingInputs>) => void
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Financing section. */
function FinancingSection(props: IProps) {
  const { values, purchasePrice, totalInvestment, onChange, className } = props
  const { t } = useTranslation("evaluate")

  const handleNumberChange = (field: keyof FinancingInputs, value: string) => {
    const num = parseFloat(value) || 0
    onChange({ [field]: num })
  }

  const loanBasis = values.includeAcquisitionCosts
    ? totalInvestment
    : purchasePrice
  const loanAmount = loanBasis * (values.loanPercent / 100)
  const equityAmount = totalInvestment - loanAmount
  const monthlyInterest = (loanAmount * (values.interestRatePercent / 100)) / 12
  const monthlyRepayment =
    (loanAmount * (values.repaymentRatePercent / 100)) / 12
  const debtServiceMonthly = monthlyInterest + monthlyRepayment

  const loanLabel = values.includeAcquisitionCosts
    ? t("form.loan.loanPercentOfTotal")
    : t("form.loan.loanPercentOfPrice")

  return (
    <InputSection
      title={t("form.loan.title")}
      description={t("form.loan.description")}
      className={className}
    >
      {/* 110% financing toggle */}
      <div className="flex items-start gap-3">
        <Checkbox
          id="includeAcquisitionCosts"
          checked={values.includeAcquisitionCosts}
          onCheckedChange={(checked) =>
            onChange({ includeAcquisitionCosts: checked === true })
          }
          className="mt-0.5"
        />
        <div>
          <Label
            htmlFor="includeAcquisitionCosts"
            className="cursor-pointer leading-tight"
          >
            {t("form.loan.includeCosts")}
          </Label>
          <p className="text-xs text-muted-foreground mt-1">
            {t("form.loan.includeCostsHint")}
          </p>
        </div>
      </div>

      {values.includeAcquisitionCosts && (
        <div className="border-l-2 pl-3">
          <p className="text-xs text-muted-foreground">
            {t("form.loan.includeCostsExplainer")}
          </p>
        </div>
      )}

      {/* Loan settings */}
      <FormRow htmlFor="loanPercent" label={loanLabel}>
        <Input
          id="loanPercent"
          type="number"
          step="5"
          min="0"
          max="100"
          placeholder={t("form.loan.loanPercentPlaceholder")}
          value={values.loanPercent || ""}
          onChange={(e) => handleNumberChange("loanPercent", e.target.value)}
        />
      </FormRow>
      <FormRow htmlFor="interestRate" label={t("form.loan.interestRate")}>
        <Input
          id="interestRate"
          type="number"
          step="0.1"
          min="0"
          max="15"
          placeholder={t("form.loan.interestRatePlaceholder")}
          value={values.interestRatePercent || ""}
          onChange={(e) =>
            handleNumberChange("interestRatePercent", e.target.value)
          }
        />
      </FormRow>
      <FormRow htmlFor="repaymentRate" label={t("form.loan.repaymentRate")}>
        <Input
          id="repaymentRate"
          type="number"
          step="0.5"
          min="0"
          max="10"
          placeholder={t("form.loan.repaymentRatePlaceholder")}
          value={values.repaymentRatePercent || ""}
          onChange={(e) =>
            handleNumberChange("repaymentRatePercent", e.target.value)
          }
        />
      </FormRow>

      {/* Financing summary */}
      {purchasePrice > 0 && (
        <SummaryRows
          rows={[
            ...(values.includeAcquisitionCosts
              ? [
                  {
                    label: t("form.loan.loanBasis"),
                    value: CURRENCY_FORMATTER.format(totalInvestment),
                  },
                ]
              : []),
            {
              label: t("form.loan.loan"),
              value: CURRENCY_FORMATTER.format(loanAmount),
            },
            {
              label: t("form.loan.ownMoney"),
              value: CURRENCY_FORMATTER.format(Math.max(equityAmount, 0)),
            },
            {
              label: t("form.loan.interestPerMonth"),
              value: CURRENCY_FORMATTER.format(monthlyInterest),
            },
            {
              label: t("form.loan.repaymentPerMonth"),
              value: CURRENCY_FORMATTER.format(monthlyRepayment),
            },
            {
              label: t("form.loan.paymentPerMonth"),
              value: CURRENCY_FORMATTER.format(debtServiceMonthly),
              strong: true,
            },
          ]}
        />
      )}
    </InputSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FinancingSection }
