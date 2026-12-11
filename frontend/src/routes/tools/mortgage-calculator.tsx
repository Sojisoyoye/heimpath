import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { MortgageAmortisation } from "@/components/Calculators"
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

export const Route = createFileRoute("/tools/mortgage-calculator")({
  component: MortgageCalculatorPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    propertyPrice?: number
    downPaymentPercent?: number
    interestRate?: number
    initialRepaymentRate?: number
    fixedRatePeriod?: number
  } => ({
    propertyPrice: parseSearchNumber(search.propertyPrice),
    downPaymentPercent: parseSearchNumber(search.downPaymentPercent),
    interestRate: parseSearchNumber(search.interestRate),
    initialRepaymentRate: parseSearchNumber(search.initialRepaymentRate),
    fixedRatePeriod: parseSearchNumber(search.fixedRatePeriod),
  }),
  head: () => ({
    ...toolsMeta(
      i18next.t("tools:pages.mortgage.meta.title"),
      i18next.t("tools:pages.mortgage.meta.description"),
      "/tools/mortgage-calculator",
      "tool-mortgage-calculator",
    ),
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function MortgageCalculatorPage() {
  const initialValues = Route.useSearch()
  const { t } = useTranslation("tools")

  return (
    <ToolsPageLayout
      disclaimerVariant="financial"
      title={t("pages.mortgage.title")}
      description={t("pages.mortgage.description")}
    >
      <MortgageAmortisation initialValues={initialValues} />
    </ToolsPageLayout>
  )
}
