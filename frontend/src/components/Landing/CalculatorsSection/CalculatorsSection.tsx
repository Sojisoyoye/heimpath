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
import { useTranslation } from "react-i18next"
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

/** Each tab's full calculator; the copy is under calculators.tabs.<tab>. */
const TAB_HREF: Record<CalculatorTab, string> = {
  mortgage: "/tools/mortgage-calculator",
  "purchase-cost": "/tools/property-cost-calculator",
  "property-evaluation": "/tools/roi-calculator",
}

const TABS: readonly CalculatorTab[] = [
  "mortgage",
  "purchase-cost",
  "property-evaluation",
]

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Tabbed calculator section with dynamic left-column copy. */
function CalculatorsSection() {
  const { t } = useTranslation("landing")
  const [tab, setTab] = useState<CalculatorTab>("mortgage")

  return (
    <section id="calculators" className="border-y py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <AnimateIn>
          <p className="text-sm font-medium text-ink-3">
            {t("calculators.free")}
          </p>
        </AnimateIn>

        <div className="mt-4 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <AnimateIn>
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {t(`calculators.tabs.${tab}.headline`)}
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              {t(`calculators.tabs.${tab}.sub`)}
            </p>
            <Link
              to={TAB_HREF[tab]}
              className="mt-6 inline-flex items-center gap-2 rounded-sm text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {t(`calculators.tabs.${tab}.learnMore`)}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </AnimateIn>

          <AnimateIn delayMs={100}>
            <Tabs value={tab} onValueChange={(v) => setTab(v as CalculatorTab)}>
              <TabsList className="grid w-full grid-cols-3">
                {TABS.map((value) => (
                  <TabsTrigger key={value} value={value}>
                    {t(`calculators.tabs.${value}.label`)}
                  </TabsTrigger>
                ))}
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
