import { Link } from "@tanstack/react-router"
import { Calculator, Check } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  type IMortgageLandingPage,
  MORTGAGE_LANDING_PAGES,
  MORTGAGE_PAGES_REVIEWED,
} from "@/common/constants/mortgageLandingPages"
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
} from "@/common/structuredData"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { JsonLd } from "@/components/Common/JsonLd"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { NavCard } from "@/components/Common/NavCard"
import {
  buildFaqJsonLd,
  formatSince,
} from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  page: IMortgageLandingPage
}

/******************************************************************************
                              Components
******************************************************************************/

/** Public long-tail mortgage landing page (#319). */
function MortgageLandingPage(props: Readonly<IProps>) {
  const { page } = props
  const path = `/mortgages/${page.slug}`
  const others = MORTGAGE_LANDING_PAGES.filter((p) => p.slug !== page.slug)

  return (
    <article
      className="mx-auto max-w-4xl space-y-8"
      data-testid="mortgage-landing-page"
    >
      <JsonLd
        data={buildArticleJsonLd({
          headline: page.title,
          description: page.metaDescription,
          path,
          dateModified: MORTGAGE_PAGES_REVIEWED,
        })}
      />
      <JsonLd data={buildFaqJsonLd(page.faqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Mortgages", path: "/mortgages" },
          { name: page.title, path },
        ])}
      />

      <LearnBreadcrumb
        items={[
          { label: "Mortgages", to: "/mortgages" },
          { label: page.title },
        ]}
      />

      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{page.title}</h1>
        <p className="text-lg text-muted-foreground">{page.intro}</p>
        <p className="text-sm text-muted-foreground">
          Last reviewed {formatSince(MORTGAGE_PAGES_REVIEWED)}. Lender criteria
          vary and change often; treat figures as typical ranges.
        </p>
      </header>

      <Card>
        <CardContent className="pt-6">
          <ul className="space-y-2" data-testid="mortgage-key-points">
            {page.keyPoints.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {page.sections.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2 className="text-2xl font-semibold">{section.heading}</h2>
          {section.paragraphs?.map((p) => (
            <p key={p} className="text-muted-foreground">
              {p}
            </p>
          ))}
          {section.bullets && (
            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              {section.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Calculator className="h-5 w-5 text-primary" aria-hidden />
          Run your numbers
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/tools/mortgage-calculator">Mortgage calculator</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tools/property-cost-calculator">
              Buying cost calculator
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tools/grunderwerbsteuer">Transfer tax by state</Link>
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Frequently asked questions</h2>
        {page.faqs.map((faq) => (
          <div key={faq.question} className="space-y-1">
            <h3 className="font-semibold">{faq.question}</h3>
            <p className="text-muted-foreground">{faq.answer}</p>
          </div>
        ))}
      </section>

      {others.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Related</h2>
          <ul className="space-y-2">
            {others.map((p) => (
              <li key={p.slug}>
                <Link
                  to="/mortgages/$slug"
                  params={{ slug: p.slug }}
                  className="text-primary hover:underline"
                >
                  {p.title}
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/glossary/$slug"
                params={{ slug: "vorfaelligkeitsentschaedigung" }}
                className="text-primary hover:underline"
              >
                Prepayment penalty (Vorfälligkeitsentschädigung) explained
              </Link>
            </li>
          </ul>
        </section>
      )}

      <LegalDisclaimer variant="financial" />
    </article>
  )
}

/** Index of the mortgage landing pages. */
function MortgageLandingIndex() {
  const { t } = useTranslation("learn")

  return (
    <div className="mx-auto max-w-4xl space-y-8" data-testid="mortgages-index">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Mortgages", path: "/mortgages" },
        ])}
      />
      <LearnBreadcrumb items={[{ label: t("breadcrumb.mortgages") }]} />
      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{t("mortgages.title")}</h1>
        <p className="text-lg text-muted-foreground">
          {t("mortgages.subtitle")}
        </p>
      </header>
      <ul className="border-t">
        {MORTGAGE_LANDING_PAGES.map((p) => (
          <li key={p.slug}>
            <NavCard
              layout="row"
              title={p.title}
              to="/mortgages/$slug"
              params={{ slug: p.slug }}
              description={p.metaDescription}
              headingLevel="h2"
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageLandingIndex, MortgageLandingPage }
