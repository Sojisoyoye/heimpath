import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import {
  formatPassOffer,
  formatPassPrice,
  PASS_FALLBACK,
  VAT_NOTE,
  VAT_NOTES,
} from "@/common/constants/passes"
import { passLaunchNote } from "@/common/utils/passCopy"
import { Button } from "@/components/ui/button"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"

import { DEMO_SEARCH, EvaluationPreview } from "./EvaluationPreview"

/******************************************************************************
                              Constants
******************************************************************************/

/** The prerender fallback's VAT wording, as a translation key. */
const VAT_KEY =
  VAT_NOTE === VAT_NOTES.kleinunternehmer ? "kleinunternehmer" : "inclusive"

const TEXT_LINK =
  "rounded-sm text-[15px] font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Hero: the one-liner, one primary action and an example
 * of the result the free check gives you (copy deck §1–§4). */
function HeroSection() {
  const { t } = useTranslation("landing")
  // Prerendered with the fallback; the live price (e.g. the launch offer)
  // replaces it once the API answers.
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  // English keeps the shared offer wording; German gets its own sentence.
  const offer = t("hero.offer", {
    offer: formatPassOffer({ ...pass, vat_note: VAT_NOTE }),
    price: formatPassPrice(pass.price_eur_cents),
    months: pass.duration_months,
    vat: t(`hero.vat.${VAT_KEY}`),
  })
  const launchNote = passLaunchNote(pass)

  return (
    <section className="border-b bg-background" data-testid="landing-hero">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-16 md:px-6 md:pt-20 md:pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-20">
        <div className="max-w-xl">
          <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-balance text-foreground sm:text-5xl lg:text-[58px]">
            {t("hero.title")}
          </h1>

          <p className="mt-5 max-w-[44ch] text-lg leading-normal text-muted-foreground">
            {t("hero.subtitle")}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            {/* The page's one primary action (copy deck §4). */}
            <Button
              size="lg"
              className="h-11 px-6 text-[15px]"
              asChild
              data-primary-cta=""
            >
              <Link to="/tools/roi-calculator">{t("actions.checkFree")}</Link>
            </Button>
            {/* Secondary: the result for a sample apartment, no typing needed. */}
            <Link
              to="/tools/roi-calculator"
              search={DEMO_SEARCH}
              className={TEXT_LINK}
            >
              {t("actions.tryDemo")}
            </Link>
            <a href="#features" className={TEXT_LINK}>
              {t("actions.seeHow")}
            </a>
          </div>

          <p className="mt-4 text-sm text-pretty text-ink-3">
            {offer}
            {launchNote && ` ${launchNote}`}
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
