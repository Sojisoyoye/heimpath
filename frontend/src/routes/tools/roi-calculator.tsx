import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"

import { PropertyEvaluationCalculator } from "@/components/Calculators"
import { ToolsPageLayout } from "@/components/Tools/ToolsPageLayout"
import { toolsMeta } from "@/components/Tools/toolsMeta"

/******************************************************************************
                              Functions
******************************************************************************/

function parseSearchNumber(value: unknown): number | undefined {
  if (typeof value === "number") return value
  if (typeof value === "string") return Number.parseFloat(value) || undefined
  return undefined
}

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/tools/roi-calculator")({
  component: ROICalculatorPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    purchasePrice?: number
    state?: string
    squareMeters?: number
    monthlyRent?: number
  } => ({
    purchasePrice: parseSearchNumber(search.purchasePrice),
    state: typeof search.state === "string" ? search.state : undefined,
    squareMeters: parseSearchNumber(search.squareMeters),
    monthlyRent: parseSearchNumber(search.monthlyRent),
  }),
  head: () => ({
    ...toolsMeta(
      "German Rental Property ROI Calculator - HeimPath",
      "Analyse a rental investment in Germany for free: monthly cashflow after tax, cash needed, gross and net yield and the top red flag.",
      "/tools/roi-calculator",
      "tool-roi-calculator",
    ),
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function ROICalculatorPage() {
  const { purchasePrice, state, squareMeters, monthlyRent } = Route.useSearch()
  // The result's verdict is the page's h1, so the tool title shows on the
  // inputs step (and in the prerendered page) only.
  const [step, setStep] = useState<"inputs" | "result">("inputs")

  return (
    <ToolsPageLayout
      showHeader={step === "inputs"}
      width={step === "result" ? "wide" : "default"}
      title="German Rental Property ROI Calculator"
      description="Evaluate a rental property in Germany for free: monthly cashflow after tax, cash needed, gross and net yield and the top red flag. The HeimPath Pass adds the multi-year model with tax and equity, all red flags and the PDF."
    >
      <PropertyEvaluationCalculator
        initialPurchasePrice={purchasePrice}
        initialState={state}
        initialSquareMeters={squareMeters}
        initialMonthlyRent={monthlyRent}
        showInputsTitle={false}
        onStepChange={setStep}
      />
    </ToolsPageLayout>
  )
}
