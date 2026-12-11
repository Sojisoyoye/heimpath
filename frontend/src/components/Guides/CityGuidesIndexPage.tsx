import { MapPin } from "lucide-react"
import { useTranslation } from "react-i18next"
import { CITY_GUIDES, localizeCityGuide } from "@/common/constants/cityGuides"
import { TRANSFER_TAX_STATES } from "@/common/constants/grunderwerbsteuer"
import { buildBreadcrumbJsonLd } from "@/common/structuredData"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { JsonLd } from "@/components/Common/JsonLd"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { NavCard } from "@/components/Common/NavCard"
import {
  formatEuro,
  formatRate,
} from "@/components/Tools/Grunderwerbsteuer/stateFaqs"

/******************************************************************************
                              Components
******************************************************************************/

/** Public overview of all city buying guides. */
function CityGuidesIndexPage() {
  const { t } = useTranslation("learn")

  return (
    <div
      className="mx-auto max-w-4xl space-y-8"
      data-testid="city-guides-index"
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: t("breadcrumb.guides"), path: "/guides" },
        ])}
      />

      <LearnBreadcrumb items={[{ label: t("breadcrumb.guides") }]} />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{t("guides.title")}</h1>
        <p className="text-lg text-muted-foreground">{t("guides.subtitle")}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {CITY_GUIDES.map((c) => {
          const guide = localizeCityGuide(c)
          const state = TRANSFER_TAX_STATES.find(
            (s) => s.code === guide.stateCode,
          )
          return (
            <NavCard
              key={guide.slug}
              title={guide.name}
              to="/guides/$city"
              params={{ city: guide.slug }}
              headingLevel="h2"
              icon={MapPin}
              description={[
                t("guides.pricePerSqm", {
                  min: formatEuro(guide.pricePerSqm.min),
                  max: formatEuro(guide.pricePerSqm.max),
                }),
                state &&
                  t("guides.transferTax", { rate: formatRate(state.rate) }),
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          )
        })}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CityGuidesIndexPage }
