import { Link } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { LAW_COUNT, LAWS_LABEL } from "@/common/constants/marketing"
import { PASS_FALLBACK } from "@/common/constants/passes"
import { inEnglishNotes } from "@/common/constants/translatedContent"
import { passDuration, passOffer } from "@/common/utils/passCopy"
import { PassCard } from "@/components/Pricing"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"
import { AnimateIn } from "./AnimateIn"
import { LandingFooter } from "./LandingFooter"
import { LandingHeader } from "./LandingHeader"

/******************************************************************************
                              Functions
******************************************************************************/

/** FAQ answers depend on whether the pass is timed or lifetime access. */
function buildFaq(t: TFunction<"pricing">, lifetime: boolean, offer: string) {
  return [
    {
      q: t("faq.subscription.q"),
      a: t("faq.subscription.a", { offer }),
    },
    // TODO(legal-review): define "lifetime" before ever selling it.
    lifetime
      ? { q: t("faq.lifetime.q"), a: t("faq.lifetime.a") }
      : { q: t("faq.ends.q"), a: t("faq.ends.a") },
    { q: t("faq.withdraw.q"), a: t("faq.withdraw.a") },
    { q: t("faq.monthly.q"), a: t("faq.monthly.a") },
    { q: t("faq.abroad.q"), a: t("faq.abroad.a") },
  ]
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Pricing page: the one-time HeimPath Pass (#312). */
function PricingPage() {
  const { t } = useTranslation("pricing")
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  const duration = passDuration(pass.duration_months)
  const offer = passOffer(pass)
  const faq = buildFaq(t, pass.lifetime, offer)
  /** Free, no account needed: the try-before-you-buy layer (#322 a). */
  const freeTools = t("free.tools", {
    returnObjects: true,
    laws: LAWS_LABEL,
    count: LAW_COUNT,
    ...inEnglishNotes(),
  })

  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />

      <main className="flex-1">
        {/* Header */}
        <section className="py-20 md:py-28">
          <AnimateIn>
            <div className="mx-auto max-w-3xl px-4 text-center md:px-6">
              <p className="mb-4 text-sm font-medium text-muted-foreground">
                {t("hero.eyebrow", { offer })}
              </p>
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
                {t("hero.title")}
              </h1>
              <p className="mt-6 text-lg text-muted-foreground">
                {t("hero.text", { duration })}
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
              <h2 className="text-2xl font-bold">{t("free.heading")}</h2>
              <ul className="mt-6 space-y-2.5">
                {freeTools.map((tool) => (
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
                  {t("free.link")}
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
                {t("faq.heading")}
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
