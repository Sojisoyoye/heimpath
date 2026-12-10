import { Link } from "@tanstack/react-router"
import { Check } from "lucide-react"

import { LAWS_LABEL } from "@/common/constants/marketing"
import {
  formatPassDuration,
  formatPassOffer,
  PASS_FALLBACK,
} from "@/common/constants/passes"
import { PassCard } from "@/components/Pricing"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"
import { AnimateIn } from "./AnimateIn"
import { LandingFooter } from "./LandingFooter"
import { LandingHeader } from "./LandingHeader"

/******************************************************************************
                              Constants
******************************************************************************/

/** Free, no account needed: the try-before-you-buy layer (#322 a). */
const FREE_TOOLS = [
  "Rent vs. Buy, mortgage, property cost and ROI calculators",
  "German property glossary in English",
  `${LAWS_LABEL} explained in plain English`,
  "Articles and buying guides",
] as const

/** FAQ answers depend on whether the pass is timed or lifetime access. */
function buildFaq(lifetime: boolean, offer: string) {
  return [
    {
      q: "Is this a subscription?",
      a: `No. The pass costs ${offer}. Nothing renews automatically and we never charge you again unless you buy the pass again.`,
    },
    lifetime
      ? {
          // TODO(legal-review): define "lifetime" before ever selling it.
          q: "What does lifetime access mean?",
          a: "You keep access to all features the pass unlocks, with nothing to renew.",
        }
      : {
          q: "What happens when my pass ends?",
          a: "We remind you two weeks before. After it ends, your saved evaluations stay in your account and you still see their free results (monthly cashflow, cash needed, yields and the top red flag); the full report, saving and sharing need the pass again. Buy again any time and the new period starts when your current one ends, so you lose no days.",
        },
    {
      q: "Can I withdraw after buying?",
      a: "Yes, within 14 days. The pass starts as soon as you pay, because you ask for that at checkout. If you withdraw within the 14 days, we refund the price minus a pro-rata amount for the days you used. Our terms explain the details and include a withdrawal form.",
    },
    {
      q: "I already have a monthly plan. What changes?",
      a: "Nothing. Monthly plans from before the pass keep working with the same features and price until you cancel them. If you want the pass instead, cancel your plan and buy the pass once it has ended.",
    },
    {
      q: "Do I need to be in Germany to use HeimPath?",
      a: "No. You can research and evaluate listings from abroad. The free calculators need no account at all.",
    },
  ]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Pricing page: the one-time HeimPath Pass (#312). */
function PricingPage() {
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  const duration = formatPassDuration(pass.duration_months)
  const offer = formatPassOffer(pass)
  const faq = buildFaq(pass.lifetime, offer)

  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />

      <main className="flex-1">
        {/* Header */}
        <section className="py-20 md:py-28">
          <AnimateIn>
            <div className="mx-auto max-w-3xl px-4 text-center md:px-6">
              <p className="mb-4 text-sm font-medium text-muted-foreground">
                {offer} · no subscription
              </p>
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
                One pass for your whole purchase.
              </h1>
              <p className="mt-6 text-lg text-muted-foreground">
                Get the full evaluation for every listing you look at, save and
                share the ones you compare, import listings with AI and follow a
                buying journey made for you. One pass, {duration}.
              </p>
            </div>
          </AnimateIn>
        </section>

        {/* Passes */}
        <section className="pb-16 md:pb-24">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <AnimateIn>
              <PassCard signupRedirect="/pricing" />
            </AnimateIn>
          </div>
        </section>

        {/* Free layer */}
        <section className="border-t py-16">
          <div className="mx-auto max-w-3xl px-4 md:px-6">
            <AnimateIn>
              <h2 className="text-2xl font-bold">Free, no account needed</h2>
              <ul className="mt-6 space-y-2.5">
                {FREE_TOOLS.map((tool) => (
                  <li key={tool} className="flex items-start gap-2 text-sm">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{tool}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm">
                <Link to="/tools" className="font-medium underline">
                  Open the free calculators
                </Link>
              </p>
            </AnimateIn>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t bg-muted/30 py-16">
          <div className="mx-auto max-w-3xl px-4 md:px-6">
            <AnimateIn>
              <h2 className="mb-10 text-center text-2xl font-bold">
                Common questions
              </h2>
            </AnimateIn>
            <AnimateIn>
              <dl className="space-y-6 text-sm">
                {faq.map(({ q, a }) => (
                  <div key={q}>
                    <dt className="font-semibold">{q}</dt>
                    <dd className="mt-1 text-muted-foreground">{a}</dd>
                  </div>
                ))}
              </dl>
            </AnimateIn>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PricingPage }
