import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { RentVsBuyCalculator } from "@/components/Calculators/RentVsBuy"
import { ToolsPageLayout } from "@/components/Tools/ToolsPageLayout"
import { toolsMeta } from "@/components/Tools/toolsMeta"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/tools/rent-vs-buy-calculator")({
  component: RentVsBuyCalculatorPage,
  head: () => ({
    ...toolsMeta(
      i18next.t("tools:pages.rentVsBuy.meta.title"),
      i18next.t("tools:pages.rentVsBuy.meta.description"),
      "/tools/rent-vs-buy-calculator",
      "tool-rent-vs-buy-calculator",
    ),
  }),
})

function RentVsBuyCalculatorPage() {
  const { t } = useTranslation("tools")

  return (
    <ToolsPageLayout
      disclaimerVariant="financial"
      title={t("pages.rentVsBuy.title")}
      description={t("pages.rentVsBuy.description")}
    >
      <RentVsBuyCalculator />
    </ToolsPageLayout>
  )
}
