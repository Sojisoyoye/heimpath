import { Link } from "@tanstack/react-router"
import { MapPin } from "lucide-react"

import { CITY_GUIDES } from "@/common/constants/cityGuides"
import { TRANSFER_TAX_STATES } from "@/common/constants/grunderwerbsteuer"
import { buildBreadcrumbJsonLd } from "@/common/structuredData"
import { JsonLd } from "@/components/Common/JsonLd"
import {
  formatEuro,
  formatRate,
} from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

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
        <h1 className="text-3xl font-bold tracking-tight">
          City guides: buying property in Germany's biggest cities
        </h1>
        <p className="text-lg text-muted-foreground">
          Typical prices, transfer tax, rent rules and neighbourhoods for the
          cities where most expats buy, in plain English.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {CITY_GUIDES.map((guide) => {
          const state = TRANSFER_TAX_STATES.find(
            (s) => s.code === guide.stateCode,
          )
          return (
            <Link
              key={guide.slug}
              to="/guides/$city"
              params={{ city: guide.slug }}
              className="group"
            >
              <Card className="h-full transition-shadow group-hover:shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-primary" aria-hidden />
                    {guide.name}
                  </CardTitle>
                  <CardDescription>
                    {formatEuro(guide.pricePerSqm.min)}–
                    {formatEuro(guide.pricePerSqm.max)} per m²
                    {state ? ` · ${formatRate(state.rate)} transfer tax` : ""}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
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
