import { Link } from "@tanstack/react-router"

import { formatPassOffer, PASS_FALLBACK } from "@/common/constants/passes"
import { Button } from "@/components/ui/button"

import { EvaluationPreview } from "./EvaluationPreview"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Hero: the one-liner, one primary action and an example
 * of the result the free check gives you (copy deck §1–§4). */
function HeroSection() {
  return (
    <section className="border-b bg-background">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-16 md:px-6 md:pt-20 md:pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-20">
        <div className="max-w-xl">
          <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-balance text-foreground sm:text-5xl lg:text-[58px]">
            Know if a German property is worth buying.
          </h1>

          <p className="mt-5 max-w-[44ch] text-lg leading-normal text-muted-foreground">
            Enter the price and rent. See cost, cash and red flags.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            {/* The page's one primary action (copy deck §4). */}
            <Button size="lg" className="h-11 px-6 text-[15px]" asChild>
              <Link to="/tools/roi-calculator">Check a property for free</Link>
            </Button>
            <a
              href="#features"
              className="rounded-sm text-[15px] font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              See how it works
            </a>
          </div>

          <p className="mt-4 text-sm text-pretty text-ink-3">
            Free calculators · HeimPath Pass {formatPassOffer(PASS_FALLBACK)}
          </p>
        </div>

        <EvaluationPreview />
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HeroSection }
