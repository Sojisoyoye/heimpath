import {
  Building2,
  ClipboardList,
  Handshake,
  Home,
  KeyRound,
  type LucideIcon,
  Search,
} from "lucide-react"
import {
  INVESTOR_ONLY_PHASE_LABELS,
  type JourneyPhaseKey,
  MARKETING_JOURNEY_PHASES,
} from "@/common/constants/marketing"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

const PHASE_DETAILS: Record<
  JourneyPhaseKey,
  {
    icon: LucideIcon
    description: string
    color: string
    ring: string
  }
> = {
  research: {
    icon: Search,
    description:
      "Explore the market, understand requirements, and identify the right location for your investment.",
    color: "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400",
    ring: "ring-blue-200 dark:ring-blue-800",
  },
  preparation: {
    icon: ClipboardList,
    description:
      "Gather documents, secure financing, and prepare for the buying process with step-by-step checklists.",
    color:
      "bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-400",
    ring: "ring-purple-200 dark:ring-purple-800",
  },
  buying: {
    icon: Handshake,
    description:
      "Navigate offers, notary appointments, and contract signing with step-by-step guidance.",
    color:
      "bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-400",
    ring: "ring-orange-200 dark:ring-orange-800",
  },
  closing: {
    icon: KeyRound,
    description:
      "Complete registration, handle final payments, and receive the keys to your new property.",
    color:
      "bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400",
    ring: "ring-green-200 dark:ring-green-800",
  },
  ownership: {
    icon: Home,
    description:
      "Handle land registry, insurance, tax setup, and property management after your purchase.",
    color: "bg-teal-100 text-teal-600 dark:bg-teal-900/40 dark:text-teal-400",
    ring: "ring-teal-200 dark:ring-teal-800",
  },
  rental_setup: {
    icon: Building2,
    description:
      "Set up rental operations, understand landlord law, analyse yields, and onboard tenants.",
    color:
      "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400",
    ring: "ring-emerald-200 dark:ring-emerald-800",
  },
}

const INVESTOR_PHASES_VERB =
  INVESTOR_ONLY_PHASE_LABELS.length > 1 ? "are" : "is"
const INVESTOR_PHASES_TEXT =
  INVESTOR_ONLY_PHASE_LABELS.length > 0
    ? ` — ${INVESTOR_ONLY_PHASE_LABELS.join(" and ")} ${INVESTOR_PHASES_VERB} added for investors`
    : ""

const PHASES = MARKETING_JOURNEY_PHASES.map((phase) => ({
  ...PHASE_DETAILS[phase.key],
  title: phase.label,
}))

/******************************************************************************
                              Components
******************************************************************************/

/** Single phase step in the timeline. */
function PhaseStep(props: { phase: (typeof PHASES)[number]; index: number }) {
  const { phase, index } = props
  const Icon = phase.icon

  return (
    <div className="flex flex-1 flex-col items-center text-center">
      {/* Step number + icon */}
      <div className="relative">
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full ${phase.color} ring-4 ${phase.ring}`}
        >
          <Icon className="h-7 w-7" />
        </div>
        <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">
          {index + 1}
        </span>
      </div>

      <h3 className="mt-4 text-xl font-bold">{phase.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{phase.description}</p>
    </div>
  )
}

/** Default component. How it works timeline section. */
function HowItWorksSection() {
  return (
    <section id="how-it-works" className="bg-muted/50 py-28 md:py-36">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-20 max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance md:text-5xl">
              How It Works
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              {PHASES.length} phases guide you from first research to owning
              your property{INVESTOR_PHASES_TEXT}.
            </p>
          </div>
        </AnimateIn>

        {/* Desktop: horizontal timeline */}
        <div className="relative hidden gap-16 lg:flex">
          {/* Dashed connector line — centred on icon circles */}
          <div className="pointer-events-none absolute left-[8%] right-[8%] top-8 border-t-2 border-dashed border-muted-foreground/25" />

          {PHASES.map((phase, i) => (
            <AnimateIn
              key={phase.title}
              delayMs={(i + 1) * 150}
              className="flex-1"
            >
              <PhaseStep phase={phase} index={i} />
            </AnimateIn>
          ))}
        </div>

        {/* Tablet: 3-column grid */}
        <div className="hidden grid-cols-3 gap-14 md:grid lg:hidden">
          {PHASES.map((phase, i) => (
            <AnimateIn key={phase.title} delayMs={(i + 1) * 150}>
              <PhaseStep phase={phase} index={i} />
            </AnimateIn>
          ))}
        </div>

        {/* Mobile: vertical timeline */}
        <div className="flex flex-col gap-10 md:hidden">
          {PHASES.map((phase, i) => {
            const Icon = phase.icon
            return (
              <AnimateIn key={phase.title} delayMs={(i + 1) * 100}>
                <div className="flex items-start gap-4">
                  <div className="flex flex-col items-center">
                    <div
                      className={`relative flex h-12 w-12 items-center justify-center rounded-full ${phase.color} ring-4 ${phase.ring}`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[10px] font-bold text-background">
                        {i + 1}
                      </span>
                    </div>
                    {i < PHASES.length - 1 && (
                      <div className="mt-2 h-full w-px border-l-2 border-dashed border-muted-foreground/25" />
                    )}
                  </div>
                  <div className="self-center pb-4">
                    <h3 className="text-xl font-bold">{phase.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {phase.description}
                    </p>
                  </div>
                </div>
              </AnimateIn>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { HowItWorksSection }
