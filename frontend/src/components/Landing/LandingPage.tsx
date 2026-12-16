import { lazy, Suspense } from "react"
import { ComparisonTable } from "./ComparisonTable"
import { CtaSection } from "./CtaSection"
import { FeaturesSection } from "./FeaturesSection"
import { FounderVideoSection } from "./FounderVideoSection"
import { FreeLibrarySection } from "./FreeLibrarySection"
import { HeroSection } from "./HeroSection"
import { HowItWorksSection } from "./HowItWorksSection"
import { LandingFooter } from "./LandingFooter"
import { LandingHeader } from "./LandingHeader"
import { SampleClauseSection } from "./SampleClauseSection"
import { TestimonialsSection } from "./TestimonialsSection"

// Lazy-loaded so the calculator's auth-aware hooks (isLoggedIn) are excluded
// from the homepage's SSG/SSR render (Suspense renders the fallback during
// renderToString, avoiding hydration mismatches for logged-in users).
const CalculatorsSection = lazy(() => import("./CalculatorsSection"))

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Full landing page composed of all sections. */
function LandingPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <HeroSection />
        {/* Renders nothing until marketing.json has founderVideo.src. */}
        <FounderVideoSection />
        <Suspense
          fallback={
            <div className="border-y bg-muted/30 py-20 md:py-28 min-h-[720px]" />
          }
        >
          <CalculatorsSection />
        </Suspense>
        <FeaturesSection />
        <HowItWorksSection />
        <FreeLibrarySection />
        <ComparisonTable />
        <SampleClauseSection />
        {/* Renders nothing until there are approved testimonials. */}
        <TestimonialsSection />
        <CtaSection />
      </main>
      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default LandingPage
