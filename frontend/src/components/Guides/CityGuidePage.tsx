import { Link } from "@tanstack/react-router"
import { AlertTriangle, Calculator, MapPin, Scale } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  CITY_GUIDES,
  CITY_GUIDES_REVIEWED,
  type ICityGuide,
  localizeCityGuide,
} from "@/common/constants/cityGuides"
import {
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
} from "@/common/structuredData"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { JsonLd } from "@/components/Common/JsonLd"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  formatEuro,
  formatRate,
  formatSince,
  inState,
  stateLabel,
} from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { i18next } from "@/i18n"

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

/** Meta description; pass the guide in the page's language. */
function cityGuideDescription(guide: ICityGuide): string {
  return i18next.t("guides:city.metaDescription", { city: guide.name })
}

/******************************************************************************
                              Components
******************************************************************************/

/** Key numbers: price per m², example apartment and transfer tax. */
function KeyFacts(props: Readonly<IProps>) {
  const { guide } = props
  const { t } = useTranslation("guides")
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
            {t("city.typicalPrice")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold" data-testid="city-price-range">
            {formatEuro(guide.pricePerSqm.min)}–
            {formatEuro(guide.pricePerSqm.max)}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("city.perSqmAsking")}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {t("city.exampleFlat", { size: EXAMPLE_SIZE_SQM })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">≈ {formatEuro(midPrice)}</p>
          <p className="text-sm text-muted-foreground">
            {t("city.exampleBeforeCosts")}
          </p>
        </CardContent>
      </Card>
      {state && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("city.transferTax", { state: stateLabel(state) })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold" data-testid="city-transfer-tax">
              {formatRate(state.rate)}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("city.onExample", {
                amount: formatEuro(transferTaxFor(midPrice, state.rate)),
              })}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/** Public SEO guide for buying property in one city. */
function CityGuidePage(props: Readonly<IProps>) {
  const { t } = useTranslation(["guides", "learn"])
  const guide = localizeCityGuide(props.guide)
  const state = TRANSFER_TAX_STATES.find((s) => s.code === guide.stateCode)
  const path = `/guides/${guide.slug}`
  const headline = t("city.headline", { city: guide.name })
  const others = CITY_GUIDES.filter((c) => c.slug !== guide.slug).map((c) =>
    localizeCityGuide(c),
  )
  const guidesLabel = t("learn:breadcrumb.guides")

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
          { name: guidesLabel, path: "/guides" },
          { name: guide.name, path },
        ])}
      />

      <LearnBreadcrumb
        items={[{ label: guidesLabel, to: "/guides" }, { label: guide.name }]}
      />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{headline}</h1>
        <p className="text-lg text-muted-foreground">{guide.overview}</p>
        <p className="text-sm text-muted-foreground">
          {t("city.reviewed", { date: formatSince(CITY_GUIDES_REVIEWED) })}
        </p>
      </header>

      <KeyFacts guide={guide} />
      {guide.newBuildNote && (
        <p className="text-sm text-muted-foreground">{guide.newBuildNote}</p>
      )}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <MapPin className="h-5 w-5 text-primary" aria-hidden />
          {t("city.neighbourhoods")}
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
          {t("city.watchOut", { city: guide.name })}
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
          {t("city.rules")}
        </h2>
        <div className="space-y-3 text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">
              {t("city.rentCapLabel")}
            </span>{" "}
            {guide.rentCap.summary} {t("city.rentCapRule")}
          </p>
          <p>
            <span className="font-medium text-foreground">
              {t("city.erbbaurechtLabel")}
            </span>{" "}
            {guide.erbbaurecht}
          </p>
          {state && (
            <p>
              <span className="font-medium text-foreground">
                {t("city.transferTaxLabel")}
              </span>{" "}
              {state.since
                ? t("city.transferTaxRateSince", {
                    rate: formatRate(state.rate),
                    inState: inState(state),
                    date: formatSince(state.since),
                  })
                : t("city.transferTaxRate", {
                    rate: formatRate(state.rate),
                    inState: inState(state),
                  })}
              .{" "}
              <Link
                to="/tools/grunderwerbsteuer/$state"
                params={{ state: state.slug }}
                className="text-primary hover:underline"
              >
                {t("city.stateGuide", { state: stateLabel(state) })}
              </Link>
              .
            </p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Calculator className="h-5 w-5 text-primary" aria-hidden />
          {t("tools.runNumbers")}
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link
              to="/tools/property-cost-calculator"
              search={{ state: guide.stateCode }}
            >
              {t("city.buyingCostsIn", { city: guide.name })}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tools/mortgage-calculator">
              {t("tools.mortgageCalculator")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tools/roi-calculator">
              {t("tools.rentalReturnCalculator")}
            </Link>
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">{t("city.otherGuides")}</h2>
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
