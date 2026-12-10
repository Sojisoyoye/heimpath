/**
 * Phase Completion CTA
 * Full-width plain card shown when all steps in a phase are complete.
 * Displays phase-specific stats drawn from the journey context.
 */

import type { TFunction } from "i18next"
import { ArrowRight, Building2, Check, PartyPopper } from "lucide-react"
import { useTranslation } from "react-i18next"

import { GERMAN_STATES, JOURNEY_PHASES } from "@/common/constants"
import { formatEur } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { JourneyPhase, JourneyPublic } from "@/models/journey"
import { useJourneyContext } from "./JourneyContext"

interface IProps {
  currentPhase: JourneyPhase
  /** Keys of phases that have steps in this journey (determines next-phase target). */
  activePhaseKeys: string[]
  onContinue: (nextPhase: JourneyPhase) => void
  /**
   * Override the canonical next phase. When provided, this phase is used as
   * the navigation target instead of the canonical JOURNEY_PHASES successor.
   * Use this to navigate to the phase containing the first incomplete step
   * (by step_number), which may differ from the canonical order for journeys
   * where steps span phases non-sequentially (e.g. rent_out investors).
   */
  nextPhaseKey?: JourneyPhase
  /** Called when the user clicks "Add to Portfolio" on the all-phases-complete card. */
  onAddToPortfolio?: () => void
}

interface IStatCardProps {
  stat: StatItem
  index: number
}

interface StatItem {
  label: string
  value: string
}

/******************************************************************************
                              Constants
******************************************************************************/

// Max stat mini-cards shown in the celebration card.
const MAX_DISPLAY_STATS = 3

// Stagger delay increment per stat card (ms). Keeps total duration under ~300ms.
const STAT_ANIMATION_DELAY_MS = 80

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Compute up to MAX_DISPLAY_STATS contextual stats for the completed phase.
 * Only includes stats for which data is present on the journey.
 */
function _buildPhaseStats(
  journey: JourneyPublic,
  phase: JourneyPhase,
  t: TFunction<"plan">,
): StatItem[] {
  const phaseSteps = journey.steps.filter((s) => s.phase === phase)
  const completedCount = phaseSteps.filter(
    (s) => s.status === "completed" || s.status === "skipped",
  ).length

  const stateName =
    GERMAN_STATES.find((s) => s.code === journey.property_location)?.name ??
    journey.property_location

  // Use the label up to the first opening parenthesis to avoid displaying
  // the German term in brackets (e.g. "Cash purchase" instead of "Cash purchase (Barkauf)").
  const financingLabel = journey.financing_type
    ? t(`financingTypes.${journey.financing_type}`).split(" (")[0]
    : undefined
  const stepsDone = {
    label: t("phaseComplete.stats.stepsDone"),
    value: t("phaseComplete.stats.stepsDoneValue", {
      completed: completedCount,
      total: phaseSteps.length,
    }),
  }
  const location = stateName
    ? { label: t("phaseComplete.stats.location"), value: stateName }
    : null
  const financing = financingLabel
    ? { label: t("phaseComplete.stats.financing"), value: financingLabel }
    : null

  let stats: (StatItem | null)[]

  if (phase === "research") {
    const budget = journey.budget_euros
      ? {
          label: t("phaseComplete.stats.budget"),
          value: formatEur(journey.budget_euros),
        }
      : null
    const avgPrice = journey.market_insights?.avg_price_per_sqm
    const market = avgPrice
      ? {
          label: t("phaseComplete.stats.marketAvg"),
          value: t("phaseComplete.stats.perSqm", {
            amount: formatEur(avgPrice),
          }),
        }
      : null
    stats = [budget, location, market]
  } else if (phase === "preparation") {
    stats = [financing, location, stepsDone]
  } else {
    stats = [location, stepsDone, financing]
  }

  return stats
    .filter((s): s is StatItem => s !== null)
    .slice(0, MAX_DISPLAY_STATS)
}

/******************************************************************************
                              Components
******************************************************************************/

/** A single stat mini-card inside the celebration card. */
function StatCard(props: Readonly<IStatCardProps>) {
  const { stat, index } = props
  return (
    <div
      className="animate-in fade-in-0 zoom-in-95 min-w-0 flex-1 rounded-lg border px-3 py-2"
      style={{
        animationDelay: `${(index + 1) * STAT_ANIMATION_DELAY_MS}ms`,
        animationFillMode: "both",
      }}
    >
      <p className="truncate text-xs text-muted-foreground">{stat.label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold">{stat.value}</p>
    </div>
  )
}

/** Default component. Phase completion celebration card. */
function PhaseCompletionCta(props: Readonly<IProps>) {
  const {
    currentPhase,
    activePhaseKeys,
    onContinue,
    nextPhaseKey,
    onAddToPortfolio,
  } = props

  const { t } = useTranslation("plan")
  const { journey } = useJourneyContext()

  // Only consider phases that actually have steps in this journey, preserving
  // canonical JOURNEY_PHASES order.
  const visiblePhases = JOURNEY_PHASES.filter((p) =>
    activePhaseKeys.includes(p.key),
  )

  const phaseIndex = visiblePhases.findIndex((p) => p.key === currentPhase)
  const canonicalIsLast =
    phaseIndex === -1 || phaseIndex === visiblePhases.length - 1
  const canonicalNext = canonicalIsLast ? null : visiblePhases[phaseIndex + 1]

  // Use the explicit override if provided, otherwise fall back to the canonical
  // successor. The override ensures users navigate to the section that actually
  // contains their next incomplete step, rather than the canonical next phase
  // (which can differ when steps span phases non-sequentially).
  const nextPhase = nextPhaseKey
    ? (visiblePhases.find((p) => p.key === nextPhaseKey) ?? canonicalNext)
    : canonicalNext
  const isLastPhase = nextPhase === null

  const currentLabel =
    phaseIndex >= 0
      ? t(`phases.${visiblePhases[phaseIndex].key}`)
      : currentPhase

  const displayStats = _buildPhaseStats(journey, currentPhase, t)

  if (isLastPhase) {
    return (
      <Card className="animate-in fade-in-0 zoom-in-95 duration-200">
        <CardContent className="flex flex-col items-center gap-4 py-6 text-center sm:flex-row sm:text-left">
          <PartyPopper
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-primary"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold">
              {t("phaseComplete.allTitle")}
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("phaseComplete.allBody")}
            </p>
          </div>
          {onAddToPortfolio && (
            <Button className="shrink-0 gap-2" onClick={onAddToPortfolio}>
              <Building2 className="h-4 w-4" />
              {t("portfolio.add")}
            </Button>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="animate-in fade-in-0 zoom-in-95 overflow-hidden duration-200">
      <CardContent className="flex flex-col gap-4 py-6">
        {/* Header row */}
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
          <Check aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold">
              {t("phaseComplete.title", { phase: currentLabel })}
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t(`phaseComplete.messages.${currentPhase}`, {
                defaultValue: t("phaseComplete.fallback"),
              })}
            </p>
          </div>
        </div>

        {/* Phase stats */}
        {displayStats.length > 0 && (
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            {displayStats.map((stat, i) => (
              <StatCard key={stat.label} stat={stat} index={i} />
            ))}
          </div>
        )}

        {/* CTA */}
        <div className="flex justify-center sm:justify-end">
          <Button
            className="w-full gap-2 sm:w-auto"
            onClick={() => onContinue(nextPhase!.key as JourneyPhase)}
          >
            {t("phaseComplete.begin", {
              phase: nextPhase ? t(`phases.${nextPhase.key}`) : "",
            })}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PhaseCompletionCta }
