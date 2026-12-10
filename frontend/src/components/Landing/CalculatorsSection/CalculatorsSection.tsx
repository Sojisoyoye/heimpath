/**
 * Calculators Section
 * Landing-page tabbed calculator widget (Mortgage / Purchase Cost /
 * Property Evaluation), each with dynamic left-column copy and a compact
 * preview. Mortgage and Purchase Cost link out to their full detailed
 * /tools page; Property Evaluation collects a couple of basics only and
 * redirects — its full result is gated behind sign-up on that page.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useState } from "react"
import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AnimateIn } from "../AnimateIn"
import { MortgagePreview } from "./MortgagePreview"
import { PropertyEvaluationPreview } from "./PropertyEvaluationPreview"
import { PurchaseCostPreview } from "./PurchaseCostPreview"

/******************************************************************************
                              Types
******************************************************************************/

type CalculatorTab = "mortgage" | "purchase-cost" | "property-evaluation"

/******************************************************************************
                              Constants
******************************************************************************/

const TAB_DISCLAIMER: Record<CalculatorTab, LegalDisclaimerVariant> = {
  mortgage: "financial",
  "purchase-cost": "tax",
  "property-evaluation": "tax",
}

const TAB_COPY: Record<
  CalculatorTab,
  {
    headline: string
    sub: string
    learnMore: string
    href: string
  }
> = {
  mortgage: {
    headline:
      "Calculate your monthly mortgage payment before you sign anything.",
    sub: "See a full amortisation schedule and compare interest rates side by side for property financing in Germany.",
    learnMore: "Try the full mortgage calculator",
    href: "/tools/mortgage-calculator",
  },
  "purchase-cost": {
    headline: "See your true purchase cost before you make an offer.",
    sub: "Grunderwerbsteuer, notary, land registry, and agent commission — every hidden cost accounted for.",
    learnMore: "Try the full cost calculator",
    href: "/tools/property-cost-calculator",
  },
  "property-evaluation": {
    headline: "Evaluate a property in minutes.",
    sub: "Found a listing? Estimate your monthly costs, cashflow, and return on investment before you commit. The property evaluation gives you a clear picture in minutes.",
    learnMore: "Fill in a few details to get started",
    href: "/tools/roi-calculator",
  },
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Tabbed calculator section with dynamic left-column copy. */
function CalculatorsSection() {
  const [tab, setTab] = useState<CalculatorTab>("mortgage")
  const copy = TAB_COPY[tab]

  return (
    <section id="calculators" className="border-y py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <AnimateIn>
          <p className="text-sm font-medium text-ink-3">
            Free, no sign-up required
          </p>
        </AnimateIn>

        <div className="mt-4 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <AnimateIn>
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {copy.headline}
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">{copy.sub}</p>
            <Link
              to={copy.href}
              className="mt-6 inline-flex items-center gap-2 rounded-sm text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {copy.learnMore}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </AnimateIn>

          <AnimateIn delayMs={100}>
            <Tabs value={tab} onValueChange={(v) => setTab(v as CalculatorTab)}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="mortgage">Mortgage</TabsTrigger>
                <TabsTrigger value="purchase-cost">Purchase cost</TabsTrigger>
                <TabsTrigger value="property-evaluation">
                  Evaluation
                </TabsTrigger>
              </TabsList>
              <div className="mt-4 flex min-h-[460px] flex-col rounded-xl border bg-card p-6">
                <TabsContent value="mortgage" className="mt-0 flex flex-col">
                  <MortgagePreview />
                </TabsContent>
                <TabsContent
                  value="purchase-cost"
                  className="mt-0 flex flex-col"
                >
                  <PurchaseCostPreview />
                </TabsContent>
                <TabsContent
                  value="property-evaluation"
                  className="mt-0 flex flex-col"
                >
                  <PropertyEvaluationPreview />
                </TabsContent>
              </div>
            </Tabs>
            <LegalDisclaimer
              variant={TAB_DISCLAIMER[tab]}
              layout="compact"
              className="mt-4"
            />
          </AnimateIn>
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CalculatorsSection }
