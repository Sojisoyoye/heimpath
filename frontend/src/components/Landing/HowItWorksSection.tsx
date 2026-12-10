import {
  Calculator,
  FileCheck,
  KeyRound,
  Landmark,
  type LucideIcon,
  PenLine,
  Receipt,
  SearchCheck,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

interface IPlanStep {
  icon: LucideIcon
  /** Copy under howItWorks.steps.<key>. */
  key:
    | "costs"
    | "financing"
    | "evaluate"
    | "offer"
    | "contract"
    | "payment"
    | "keys"
}

/** The buying plan's steps, in order (mirrors BUYING_STEP_TEMPLATES_V3). */
const PLAN_STEPS: readonly IPlanStep[] = [
  { icon: Calculator, key: "costs" },
  { icon: Landmark, key: "financing" },
  { icon: SearchCheck, key: "evaluate" },
  { icon: FileCheck, key: "offer" },
  { icon: PenLine, key: "contract" },
  { icon: Receipt, key: "payment" },
  { icon: KeyRound, key: "keys" },
]

const STEP_COUNT = PLAN_STEPS.length

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. How it works: the buying plan's steps as a plain list. */
function HowItWorksSection() {
  const { t } = useTranslation("landing")
  const numberWords: Record<string, string> = t("howItWorks.numbers", {
    returnObjects: true,
  })
  const stepCount = numberWords[STEP_COUNT] ?? String(STEP_COUNT)

  return (
    <section id="how-it-works" className="border-t py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <AnimateIn>
          <div className="lg:sticky lg:top-24">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {t("howItWorks.heading")}
            </h2>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">
              {t("howItWorks.intro", { steps: stepCount })}
            </p>
          </div>
        </AnimateIn>

        <ol className="border-b">
          {PLAN_STEPS.map((step, i) => (
            <li key={step.key} className="border-t">
              <AnimateIn delayMs={i * 60}>
                <div className="flex items-start gap-4 py-5">
                  <step.icon
                    aria-hidden="true"
                    className="mt-0.5 h-6 w-6 shrink-0 text-primary"
                  />
                  <div>
                    <p className="text-sm text-ink-3">
                      {t("howItWorks.step", { n: i + 1 })}
                    </p>
                    <h3 className="mt-0.5 font-semibold text-foreground">
                      {t(`howItWorks.steps.${step.key}.title`)}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t(`howItWorks.steps.${step.key}.description`)}
                    </p>
                  </div>
                </div>
              </AnimateIn>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HowItWorksSection }
