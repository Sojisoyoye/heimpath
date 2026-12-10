/**
 * Financing Section
 * Inputs for loan settings with optional 110% financing (acquisition costs included)
 */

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
    ? "Loan (% of total inv.)"
    : "Loan (% of price)"

  return (
    <InputSection
      title="Loan"
      description="Use the numbers from your bank offer"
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
            Include acquisition costs in loan (110% financing)
          </Label>
          <p className="text-xs text-muted-foreground mt-1">
            Finance both the purchase price and all additional costs (notary,
            broker, transfer tax, land registry)
          </p>
        </div>
      </div>

      {values.includeAcquisitionCosts && (
        <div className="border-l-2 pl-3">
          <p className="text-xs text-muted-foreground">
            110% financing means your bank loan covers the property price plus
            all acquisition costs. This reduces required equity to zero but
            increases monthly payments and total interest paid. Some German
            banks offer this to borrowers with strong credit.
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
          placeholder="e.g., 100"
          value={values.loanPercent || ""}
          onChange={(e) => handleNumberChange("loanPercent", e.target.value)}
        />
      </FormRow>
      <FormRow htmlFor="interestRate" label="Interest rate (%)">
        <Input
          id="interestRate"
          type="number"
          step="0.1"
          min="0"
          max="15"
          placeholder="e.g., 4.0"
          value={values.interestRatePercent || ""}
          onChange={(e) =>
            handleNumberChange("interestRatePercent", e.target.value)
          }
        />
      </FormRow>
      <FormRow htmlFor="repaymentRate" label="Repayment rate (%)">
        <Input
          id="repaymentRate"
          type="number"
          step="0.5"
          min="0"
          max="10"
          placeholder="e.g., 2.0"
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
                    label: "Loan basis",
                    value: CURRENCY_FORMATTER.format(totalInvestment),
                  },
                ]
              : []),
            { label: "Loan", value: CURRENCY_FORMATTER.format(loanAmount) },
            {
              label: "Your own money",
              value: CURRENCY_FORMATTER.format(Math.max(equityAmount, 0)),
            },
            {
              label: "Interest per month",
              value: CURRENCY_FORMATTER.format(monthlyInterest),
            },
            {
              label: "Repayment per month",
              value: CURRENCY_FORMATTER.format(monthlyRepayment),
            },
            {
              label: "Loan payment per month",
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
