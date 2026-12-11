import { createFileRoute } from "@tanstack/react-router"
import { BarChart2, Calculator, Home, Landmark, TrendingUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  MAX_TRANSFER_TAX_RATE,
  MIN_TRANSFER_TAX_RATE,
} from "@/common/constants/grunderwerbsteuer"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { NavCard } from "@/components/Common/NavCard"
import { formatRate } from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import { toolsMeta } from "@/components/Tools/toolsMeta"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/tools/")({
  component: ToolsIndexPage,
  head: () => ({
    ...toolsMeta(
      i18next.t("tools:index.meta.title"),
      i18next.t("tools:index.meta.description"),
      "/tools",
      "tools",
    ),
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const TOOLS = [
  {
    key: "propertyCost",
    href: "/tools/property-cost-calculator",
    icon: Calculator,
  },
  {
    key: "mortgage",
    href: "/tools/mortgage-calculator",
    icon: Home,
  },
  {
    key: "roi",
    href: "/tools/roi-calculator",
    icon: TrendingUp,
  },
  {
    key: "rentVsBuy",
    href: "/tools/rent-vs-buy-calculator",
    icon: BarChart2,
  },
  {
    key: "transferTax",
    href: "/tools/grunderwerbsteuer",
    icon: Landmark,
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

function ToolsIndexPage() {
  const { t } = useTranslation("tools")
  const range = {
    min: formatRate(MIN_TRANSFER_TAX_RATE),
    max: formatRate(MAX_TRANSFER_TAX_RATE),
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className={PAGE_TITLE_CLASS}>{t("index.title")}</h1>
        <p className="text-lg text-muted-foreground">{t("index.intro")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <NavCard
            key={tool.href}
            title={t(`index.cards.${tool.key}.title`)}
            description={t(`index.cards.${tool.key}.description`, range)}
            to={tool.href}
            icon={tool.icon}
            headingLevel="h2"
          />
        ))}
      </div>
    </div>
  )
}
