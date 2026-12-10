import {
  Calculator,
  ListChecks,
  Scale,
  SearchCheck,
  TrendingUp,
} from "lucide-react"

import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

const FEATURES = [
  {
    icon: SearchCheck,
    title: "Property evaluation",
    description: "Cashflow, yield and red flags for any listing you find.",
  },
  {
    icon: ListChecks,
    title: "A buying plan",
    description: "What to do next, from first search to the keys.",
  },
  {
    icon: TrendingUp,
    title: "Rent or buy",
    description: "See when buying beats renting in your market.",
  },
  {
    icon: Calculator,
    title: "Full purchase costs",
    description: "Transfer tax, notary, land registry and agent fees.",
  },
  {
    icon: Scale,
    title: "German property law",
    description: "Plain-English guides to the laws that affect buyers.",
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Features section — plain icon list on the left, headline on the right. */
function FeaturesSection() {
  return (
    <section id="features" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <AnimateIn>
            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {FEATURES.map((feature, i) => (
                <AnimateIn key={feature.title} delayMs={(i + 1) * 75}>
                  <div className="flex h-full flex-col gap-3 border-t pt-5">
                    <feature.icon
                      aria-hidden="true"
                      className="h-6 w-6 text-primary"
                    />
                    <div>
                      <h3 className="font-semibold text-foreground">
                        {feature.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                </AnimateIn>
              ))}
            </div>
          </AnimateIn>

          <AnimateIn delayMs={100} className="order-first lg:order-last">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              From listing to signing, in plain English
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              Monthly cost, purchase costs, red flags and a buying plan for
              international buyers in the German property market.
            </p>
          </AnimateIn>
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FeaturesSection }
