import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PropertyEvaluationCalculator } from "@/components/Calculators"
import { ToolsPageLayout } from "@/components/Tools/ToolsPageLayout"
import { toolsMeta } from "@/components/Tools/toolsMeta"
import { i18next } from "@/i18n"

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
      i18next.t("tools:pages.roi.meta.title"),
      i18next.t("tools:pages.roi.meta.description"),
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
  const { t } = useTranslation("tools")
  // The result's verdict is the page's h1, so the tool title shows on the
  // inputs step (and in the prerendered page) only.
  const [step, setStep] = useState<"inputs" | "result">("inputs")

  return (
    <ToolsPageLayout
      showHeader={step === "inputs"}
      width={step === "result" ? "wide" : "default"}
      title={t("pages.roi.title")}
      description={t("pages.roi.description")}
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
