import { Link } from "@tanstack/react-router"
import { Calculator, CheckCircle2 } from "lucide-react"

import {
  type IMortgageLandingPage,
  MORTGAGE_LANDING_PAGES,
  MORTGAGE_PAGES_REVIEWED,
} from "@/common/constants/mortgageLandingPages"
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
} from "@/common/structuredData"
import { JsonLd } from "@/components/Common/JsonLd"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  buildFaqJsonLd,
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
      className="mx-auto max-w-3xl space-y-8"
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

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/mortgages">Mortgages</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="max-w-[220px] truncate sm:max-w-none">
              {page.title}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">{page.title}</h1>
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
                <CheckCircle2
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
            <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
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

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Frequently asked questions</h2>
        {page.faqs.map((faq) => (
          <div key={faq.question} className="space-y-1">
            <h3 className="font-semibold">{faq.question}</h3>
            <p className="text-muted-foreground">{faq.answer}</p>
          </div>
        ))}
      </section>

      {others.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Related</h2>
          <ul className="space-y-1">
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
  return (
    <div className="mx-auto max-w-3xl space-y-6" data-testid="mortgages-index">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Mortgages", path: "/mortgages" },
        ])}
      />
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">
          German mortgages for expats
        </h1>
        <p className="text-lg text-muted-foreground">
          Plain-English answers to the financing questions expats ask most.
        </p>
      </header>
      <div className="grid gap-4">
        {MORTGAGE_LANDING_PAGES.map((p) => (
          <Link
            key={p.slug}
            to="/mortgages/$slug"
            params={{ slug: p.slug }}
            className="group"
          >
            <Card className="transition-shadow group-hover:shadow-md">
              <CardContent className="space-y-1 pt-6">
                <h2 className="text-lg font-semibold">{p.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {p.metaDescription}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageLandingIndex, MortgageLandingPage }
