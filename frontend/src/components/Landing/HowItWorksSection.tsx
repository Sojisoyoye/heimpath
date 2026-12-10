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

import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

interface IPlanStep {
  icon: LucideIcon
  title: string
  description: string
}

/** The buying plan's steps, in order (mirrors BUYING_STEP_TEMPLATES_V3). */
const PLAN_STEPS: readonly IPlanStep[] = [
  {
    icon: Calculator,
    title: "Know your total cost",
    description:
      "Price plus transfer tax, notary, land registry and agent fees for your state.",
  },
  {
    icon: Landmark,
    title: "Get your financing ready",
    description:
      "Check your savings, compare mortgage offers and get a financing confirmation.",
  },
  {
    icon: SearchCheck,
    title: "Find and evaluate a property",
    description:
      "Run the numbers on each listing: monthly cost, cash needed and red flags.",
  },
  {
    icon: FileCheck,
    title: "Check the paperwork and make an offer",
    description:
      "Land registry extract, energy certificate and building documents before you offer.",
  },
  {
    icon: PenLine,
    title: "Review the contract and sign at the notary",
    description:
      "Read the draft contract in plain English and know what you are signing.",
  },
  {
    icon: Receipt,
    title: "Pay the tax and the purchase price",
    description:
      "Transfer tax first, then the purchase price once the notary says it is due.",
  },
  {
    icon: KeyRound,
    title: "Get the keys and register",
    description:
      "Handover, land registry entry, insurance and registering your address.",
  },
]

const NUMBER_WORDS: Record<number, string> = {
  5: "Five",
  6: "Six",
  7: "Seven",
  8: "Eight",
}

const STEP_COUNT = PLAN_STEPS.length
const STEP_COUNT_LABEL = NUMBER_WORDS[STEP_COUNT] ?? String(STEP_COUNT)

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. How it works: the buying plan's steps as a plain list. */
function HowItWorksSection() {
  return (
    <section id="how-it-works" className="border-t py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <AnimateIn>
          <div className="lg:sticky lg:top-24">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              How it works
            </h2>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">
              {STEP_COUNT_LABEL} steps from first search to the keys. Your
              buying plan tells you what to do next and why.
            </p>
          </div>
        </AnimateIn>

        <ol className="border-b">
          {PLAN_STEPS.map((step, i) => (
            <li key={step.title} className="border-t">
              <AnimateIn delayMs={i * 60}>
                <div className="flex items-start gap-4 py-5">
                  <step.icon
                    aria-hidden="true"
                    className="mt-0.5 h-6 w-6 shrink-0 text-primary"
                  />
                  <div>
                    <p className="text-sm text-ink-3">Step {i + 1}</p>
                    <h3 className="mt-0.5 font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {step.description}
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
