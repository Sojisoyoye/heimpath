import { MapPin } from "lucide-react"

import { CITY_GUIDES } from "@/common/constants/cityGuides"
import { TRANSFER_TAX_STATES } from "@/common/constants/grunderwerbsteuer"
import { buildBreadcrumbJsonLd } from "@/common/structuredData"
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
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      data-testid="city-guides-index"
    >
      <JsonLd
        data={buildBreadcrumbJsonLd([{ name: "City guides", path: "/guides" }])}
      />

      <header className="space-y-3">
        <LearnBreadcrumb items={[{ label: "City guides" }]} />
        <h1 className="text-3xl font-bold tracking-tight">
          City guides: buying property in Germany's biggest cities
        </h1>
        <p className="text-lg text-muted-foreground">
          Typical prices, transfer tax, rent rules and neighbourhoods for
          Germany's biggest cities, in plain English.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {CITY_GUIDES.map((guide) => {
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
                `${formatEuro(guide.pricePerSqm.min)}–${formatEuro(guide.pricePerSqm.max)} per m²`,
                state && `${formatRate(state.rate)} transfer tax`,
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
