/**
 * Mortgage Amortisation
 * Main orchestrator: manages state and layout for the mortgage calculator
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn } from "@/common/utils"
import { track } from "@/lib/analytics"
import type {
  MortgageInput,
  MortgageResult,
} from "@/models/mortgageAmortisation"
import {
  CalculatorEmptyState,
  CalculatorSection,
} from "../common/CalculatorLayout"
import { MortgageAmortisationChart } from "./MortgageAmortisationChart"
import {
  MortgageAmortisationForm,
  type MortgageInitialValues,
} from "./MortgageAmortisationForm"
import { MortgageAmortisationResults } from "./MortgageAmortisationResults"
import { MortgageAmortisationTable } from "./MortgageAmortisationTable"
import { MortgageCompareRates } from "./MortgageCompareRates"
import { MortgageEducationalSection } from "./MortgageEducationalSection"
import { MortgageSaleProfitCard } from "./MortgageSaleProfitCard"
import { calculateMortgage } from "./mortgageCalculations"

interface IProps {
  className?: string
  initialValues?: MortgageInitialValues
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Build a fully-resolved mortgage input from partial prefill values, defaulting the rest. */
function buildInitialInput(
  initialValues?: MortgageInitialValues,
): MortgageInput | null {
  if (!initialValues?.propertyPrice || initialValues.propertyPrice <= 0)
    return null
  const downPaymentPercent = initialValues.downPaymentPercent ?? 20
  return {
    propertyPrice: initialValues.propertyPrice,
    downPaymentAmount: initialValues.propertyPrice * (downPaymentPercent / 100),
    downPaymentPercent,
    interestRate: initialValues.interestRate ?? 3.5,
    initialRepaymentRate: initialValues.initialRepaymentRate ?? 2,
    fixedRatePeriod: initialValues.fixedRatePeriod ?? 10,
    specialRepaymentPercent: 0,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisation(props: Readonly<IProps>) {
  const { className, initialValues } = props
  const { t } = useTranslation("calculators")

  const [result, setResult] = useState<MortgageResult | null>(() => {
    const initialInput = buildInitialInput(initialValues)
    return initialInput ? calculateMortgage(initialInput) : null
  })
  const [lastInput, setLastInput] = useState<MortgageInput | null>(() =>
    buildInitialInput(initialValues),
  )

  const handleCalculate = (input: MortgageInput) => {
    setLastInput(input)
    const res = calculateMortgage(input)
    setResult(res)
    track(ANALYTICS_EVENTS.calculatorUsed, {
      calculator: ANALYTICS_CALCULATORS.mortgageAmortisation,
    })
  }

  return (
    <div className={cn("space-y-10", className)}>
      <MortgageAmortisationForm
        onCalculate={handleCalculate}
        initialValues={initialValues}
      />

      <CalculatorSection
        title={t("mortgage.resultTitle")}
        data-testid="mortgage-result"
      >
        <div aria-live="polite">
          {result && lastInput ? (
            <MortgageAmortisationResults
              result={result}
              fixedRatePeriod={lastInput.fixedRatePeriod}
            />
          ) : (
            <CalculatorEmptyState>
              {t("mortgage.emptyState")}
            </CalculatorEmptyState>
          )}
        </div>
      </CalculatorSection>

      {result && lastInput && (
        <CalculatorSection
          title={t("mortgage.scheduleTitle")}
          description={t("mortgage.scheduleDescription")}
        >
          <MortgageAmortisationChart
            result={result}
            fixedRatePeriod={lastInput.fixedRatePeriod}
          />
          <MortgageAmortisationTable
            result={result}
            fixedRatePeriod={lastInput.fixedRatePeriod}
          />
        </CalculatorSection>
      )}

      {result && lastInput && (
        <MortgageSaleProfitCard
          result={result}
          propertyPrice={lastInput.propertyPrice}
        />
      )}

      {lastInput && <MortgageCompareRates baseInput={lastInput} />}

      <MortgageEducationalSection />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageAmortisation }
