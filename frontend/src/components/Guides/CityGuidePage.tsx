import { Link } from "@tanstack/react-router"
import { AlertTriangle, Calculator, MapPin, Scale } from "lucide-react"

import {
  CITY_GUIDES,
  CITY_GUIDES_REVIEWED,
  type ICityGuide,
} from "@/common/constants/cityGuides"
import {
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
} from "@/common/structuredData"
import { JsonLd } from "@/components/Common/JsonLd"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  formatEuro,
  formatRate,
  formatSince,
} from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  guide: ICityGuide
}

/******************************************************************************
                              Constants
******************************************************************************/

const EXAMPLE_SIZE_SQM = 70

/******************************************************************************
                              Functions
******************************************************************************/

function cityGuideDescription(guide: ICityGuide): string {
  return `Buying a flat in ${guide.name} as an expat: typical prices per m², transfer tax, rent cap, neighbourhoods and what to check before you buy. In English.`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Key numbers: price per m², example flat and transfer tax. */
function KeyFacts(props: Readonly<IProps>) {
  const { guide } = props
  const state = TRANSFER_TAX_STATES.find((s) => s.code === guide.stateCode)
  const midPrice =
    Math.round(
      (((guide.pricePerSqm.min + guide.pricePerSqm.max) / 2) *
        EXAMPLE_SIZE_SQM) /
        1000,
    ) * 1000

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Typical price, existing flats
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold" data-testid="city-price-range">
            {formatEuro(guide.pricePerSqm.min)}–
            {formatEuro(guide.pricePerSqm.max)}
          </p>
          <p className="text-sm text-muted-foreground">per m², asking price</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Example {EXAMPLE_SIZE_SQM} m² flat
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">≈ {formatEuro(midPrice)}</p>
          <p className="text-sm text-muted-foreground">
            mid-range price, before buying costs
          </p>
        </CardContent>
      </Card>
      {state && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Transfer tax ({state.nameEn})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold" data-testid="city-transfer-tax">
              {formatRate(state.rate)}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatEuro(transferTaxFor(midPrice, state.rate))} on the example
              flat
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/** Public SEO guide for buying property in one city. */
function CityGuidePage(props: Readonly<IProps>) {
  const { guide } = props
  const state = TRANSFER_TAX_STATES.find((s) => s.code === guide.stateCode)
  const path = `/guides/${guide.slug}`
  const headline = `Buying property in ${guide.name}: a guide for expats`
  const others = CITY_GUIDES.filter((c) => c.slug !== guide.slug)

  return (
    <article
      className="mx-auto max-w-4xl space-y-8"
      data-testid="city-guide-page"
    >
      <JsonLd
        data={buildArticleJsonLd({
          headline,
          description: cityGuideDescription(guide),
          path,
          dateModified: CITY_GUIDES_REVIEWED,
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "City guides", path: "/guides" },
          { name: guide.name, path },
        ])}
      />

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/guides">City guides</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{guide.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">{headline}</h1>
        <p className="text-lg text-muted-foreground">{guide.overview}</p>
        <p className="text-sm text-muted-foreground">
          Last reviewed {formatSince(CITY_GUIDES_REVIEWED)}. Prices are rough
          asking-price ranges from public listing data and vary by building and
          street.
        </p>
      </header>

      <KeyFacts guide={guide} />
      {guide.newBuildNote && (
        <p className="text-sm text-muted-foreground">{guide.newBuildNote}</p>
      )}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <MapPin className="h-5 w-5 text-primary" aria-hidden />
          Neighbourhoods
        </h2>
        <ul className="space-y-2">
          {guide.neighbourhoods.map((n) => (
            <li key={n.name}>
              <span className="font-medium">{n.name}:</span>{" "}
              <span className="text-muted-foreground">{n.note}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <AlertTriangle className="h-5 w-5 text-primary" aria-hidden />
          What to watch out for in {guide.name}
        </h2>
        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          {guide.watchOut.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Scale className="h-5 w-5 text-primary" aria-hidden />
          Rules that affect buyers
        </h2>
        <div className="space-y-3 text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">
              Rent cap (Mietpreisbremse):
            </span>{" "}
            {guide.rentCap.summary} If you plan to let the flat, new rents are
            generally limited to 10% above the local reference rent (ortsübliche
            Vergleichsmiete). New builds first let after 1 October 2014 and
            comprehensively modernised flats are exempt.
          </p>
          <p>
            <span className="font-medium text-foreground">
              Ground lease (Erbbaurecht):
            </span>{" "}
            {guide.erbbaurecht}
          </p>
          {state && (
            <p>
              <span className="font-medium text-foreground">
                Transfer tax (Grunderwerbsteuer):
              </span>{" "}
              {formatRate(state.rate)} in {state.nameEn}
              {state.since ? ` since ${formatSince(state.since)}` : ""}.{" "}
              <Link
                to="/tools/grunderwerbsteuer/$state"
                params={{ state: state.slug }}
                className="text-primary hover:underline"
              >
                See the {state.nameEn} transfer tax guide
              </Link>
              .
            </p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Calculator className="h-5 w-5 text-primary" aria-hidden />
          Run your numbers
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link
              to="/tools/property-cost-calculator"
              search={{ state: guide.stateCode }}
            >
              Buying costs in {guide.name}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tools/mortgage-calculator">Mortgage calculator</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tools/roi-calculator">Rental return calculator</Link>
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Other city guides</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {others.map((c) => (
            <li key={c.slug}>
              <Link
                to="/guides/$city"
                params={{ city: c.slug }}
                className="text-primary hover:underline"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <LegalDisclaimer variant="tax" />
    </article>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CityGuidePage, cityGuideDescription }
