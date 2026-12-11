import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { HiddenCostsCalculator } from "@/components/Calculators"
import { ToolsPageLayout } from "@/components/Tools/ToolsPageLayout"
import { toolsMeta } from "@/components/Tools/toolsMeta"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/tools/property-cost-calculator")({
  component: PropertyCostCalculatorPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    propertyPrice?: number
    state?: string
    propertyType?: string
    includeAgent?: boolean
  } => ({
    propertyPrice:
      typeof search.propertyPrice === "number"
        ? search.propertyPrice
        : typeof search.propertyPrice === "string"
          ? Number.parseFloat(search.propertyPrice) || undefined
          : undefined,
    state: typeof search.state === "string" ? search.state : undefined,
    propertyType:
      typeof search.propertyType === "string" ? search.propertyType : undefined,
    includeAgent:
      typeof search.includeAgent === "boolean"
        ? search.includeAgent
        : undefined,
  }),
  head: () => ({
    ...toolsMeta(
      i18next.t("tools:pages.propertyCost.meta.title"),
      i18next.t("tools:pages.propertyCost.meta.description"),
      "/tools/property-cost-calculator",
      "tool-property-cost-calculator",
    ),
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function PropertyCostCalculatorPage() {
  const initialValues = Route.useSearch()
  const { t } = useTranslation("tools")

  return (
    <ToolsPageLayout
      disclaimerVariant="tax"
      title={t("pages.propertyCost.title")}
      description={t("pages.propertyCost.description")}
    >
      <HiddenCostsCalculator initialValues={initialValues} />
    </ToolsPageLayout>
  )
}
