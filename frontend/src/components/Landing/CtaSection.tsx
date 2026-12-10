import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { isLoggedIn } from "@/hooks/useAuth"

import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Call-to-action banner section — headline + CTA on the
 * left, a large lifestyle photo with a supporting detail row on the right. */
function CtaSection() {
  const loggedIn = isLoggedIn()

  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <div className="grid gap-10 md:grid-cols-[0.85fr_1.4fr] md:items-center md:gap-12">
          <AnimateIn>
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {loggedIn
                ? "Pick up your buying plan."
                : "Run the numbers on your next property."}
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              {loggedIn
                ? "Pick up where you left off and take the next step toward owning property in Germany."
                : "See the monthly cost, the cash you need and the red flags of a German property before you make an offer."}
            </p>
            <div className="mt-8 flex flex-col items-start gap-4">
              {loggedIn ? (
                <Button size="lg" className="gap-2" asChild>
                  <Link to="/dashboard">
                    Open your buying plan
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button size="lg" className="gap-2" asChild>
                    <Link to="/tools/roi-calculator">
                      Check a property for free
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link
                      to="/login"
                      className="rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Log in
                    </Link>
                  </p>
                </>
              )}
            </div>
          </AnimateIn>

          <AnimateIn delayMs={100}>
            <div className="overflow-hidden rounded-lg">
              <img
                src="/images/cta-living-room.jpg"
                alt="A bright, modern living room — the kind of home HeimPath helps you own"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>

            <div className="mt-4 flex items-center gap-4 rounded-lg border bg-card p-4">
              <img
                src="/images/cta-living-room-thumb.jpg"
                alt=""
                aria-hidden="true"
                className="h-14 w-14 shrink-0 rounded-lg object-cover"
                loading="lazy"
              />
              <p className="flex-1 text-sm text-muted-foreground">
                From your first search to closing day, HeimPath supports every
                step — property evaluation, calculators and legal guidance
                included.
              </p>
              <a
                href="#features"
                className="hidden shrink-0 items-center gap-1 text-sm rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:flex"
              >
                See how it works
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </AnimateIn>
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CtaSection }
