import {
  Calculator,
  ListChecks,
  Scale,
  SearchCheck,
  TrendingUp,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { inEnglishNotes } from "@/common/constants/translatedContent"

import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

/** Copy under features.items.<key>. */
const FEATURES = [
  { icon: SearchCheck, key: "evaluation" },
  { icon: ListChecks, key: "plan" },
  { icon: TrendingUp, key: "rentOrBuy" },
  { icon: Calculator, key: "costs" },
  { icon: Scale, key: "law" },
] as const

/** The law guides are in English: German visitors don't get that pitch. */
const GERMAN_HIDDEN = new Set<string>(["law"])

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Features section — plain icon list on the left, headline on the right. */
function FeaturesSection() {
  const { t, i18n } = useTranslation("landing")
  const features =
    i18n.language === "de"
      ? FEATURES.filter((feature) => !GERMAN_HIDDEN.has(feature.key))
      : FEATURES

  return (
    <section id="features" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <AnimateIn>
            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {features.map((feature, i) => (
                <AnimateIn key={feature.key} delayMs={(i + 1) * 75}>
                  <div className="flex h-full flex-col gap-3 border-t pt-5">
                    <feature.icon
                      aria-hidden="true"
                      className="h-6 w-6 text-primary"
                    />
                    <div>
                      <h3 className="font-semibold text-foreground">
                        {t(`features.items.${feature.key}.title`)}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t(
                          `features.items.${feature.key}.description`,
                          inEnglishNotes(),
                        )}
                      </p>
                    </div>
                  </div>
                </AnimateIn>
              ))}
            </div>
          </AnimateIn>

          <AnimateIn delayMs={100} className="order-first lg:order-last">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {t("features.heading")}
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              {t("features.intro")}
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
