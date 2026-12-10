import { createFileRoute } from "@tanstack/react-router"
import { RentVsBuyCalculator } from "@/components/Calculators/RentVsBuy"
import { ToolsPageLayout } from "@/components/Tools/ToolsPageLayout"
import { toolsMeta } from "@/components/Tools/toolsMeta"

export const Route = createFileRoute("/tools/rent-vs-buy-calculator")({
  component: RentVsBuyCalculatorPage,
  head: () => ({
    ...toolsMeta(
      "Rent vs. Buy Calculator Germany - HeimPath",
      "Compare the true long-term cost of renting versus buying property in Germany. Accounts for Grunderwerbsteuer, closing costs, mortgage payments, equity, and investment opportunity cost.",
      "/tools/rent-vs-buy-calculator",
      "tool-rent-vs-buy-calculator",
    ),
  }),
})

function RentVsBuyCalculatorPage() {
  return (
    <ToolsPageLayout
      disclaimerVariant="financial"
      title="Rent vs. buy calculator"
      description="See whether buying or renting costs you less over the years, counting buying costs, the loan, your equity and what your savings could earn instead."
    >
      <RentVsBuyCalculator />
    </ToolsPageLayout>
  )
}
